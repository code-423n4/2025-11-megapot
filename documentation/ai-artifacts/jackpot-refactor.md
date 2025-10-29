# Jackpot Contract Refactor Specification

## Overview
The current Jackpot.sol contract is 31,489 bytes, exceeding the 24KB contract size limit by ~7KB. This document specifies a hybrid refactoring approach to reduce the main contract to ~18KB by splitting into three contracts.

## Current Contract Analysis
- **Total size**: 31,489 bytes (~1,000 lines)
- **Main components**: Ticket management + NFT (~400 lines), LP management (~240 lines), Drawing execution (~360 lines)
- **Target size**: Under 24KB (~18KB for safety margin)

## Recommended Approach: Hybrid Split

### Contract Size Reduction:
- **JackpotTicketNFT**: ~200 lines (ERC-721 + user ticket tracking)
- **JackpotLPManager**: ~270 lines (LP deposits/withdrawals + earnings)
- **Core Jackpot**: ~530 lines (drawing execution + game logic)
- **Total reduction**: ~12.5-13.5KB → **~18KB final size** ✅

## Fund Custody: **Main Jackpot Contract**
- **Single USDC custodian** - maintains current user approval patterns
- LP Manager and NFT contract make authorized transfer requests
- Users only approve USDC to main Jackpot contract
- Eliminates complex multi-contract approval flows

---

## 1. JackpotTicketNFT Contract

### Purpose
Lightweight NFT contract handling only ticket ownership and user ticket tracking.

### State Migration
**FROM Jackpot.sol (lines 52-56, 201-202):**
```solidity
struct UserTickets {
    uint256 totalTicketsBought;
    mapping(uint256 => uint256) ticketIds;
    mapping(uint256 => uint256) indexOfTicketId;
}

struct TrackedTicket {
    uint256 drawingId;
    uint256 ticket;
    bytes32 referralScheme;
}

mapping(address => mapping(uint256 => UserTickets)) internal userTickets;
mapping(uint256 => TrackedTicket) public tickets;
```

### Functions Migration
**FROM Jackpot.sol:**
- `getUserTickets()` (lines 729-737)
- ERC-721 functions: `name()`, `symbol()`, `tokenURI()` (lines 752-759)
- `_beforeTokenTransfer()`, `_afterTokenTransfer()` (lines 975-1001)

### New Interface Functions
```solidity
interface IJackpotTicketNFT {
    function mintTicket(
        address recipient, 
        uint256 ticketId, 
        uint256 drawingId,
        uint256 packedTicket, 
        bytes32 referralScheme
    ) external onlyAuthorized;
    
    function burnTicket(uint256 ticketId) external onlyAuthorized returns (address owner);
    function getTicketInfo(uint256 ticketId) external view returns (TrackedTicket memory);
    function validateTicketOwnership(uint256[] memory ticketIds, address claimant) external view returns (bool);
    function getUserTickets(address user, uint256 drawingId) external view returns (TrackedTicket[] memory);
}
```

---

## 2. JackpotLPManager Contract

### Purpose
Handles all LP deposit/withdrawal logic and LP-specific drawing state.

### State Migration

**FROM Jackpot.sol (lines 83-98, 208):**
```solidity
struct DepositInfo {
    uint256 amount;
    uint256 drawingId;
}

struct WithdrawalInfo {
    uint256 amountInShares;
    uint256 drawingId;
}

struct LP {
    uint256 consolidatedShares;
    DepositInfo lastDeposit;
    WithdrawalInfo pendingWithdrawal;
    uint256 claimableWithdrawals;
}

mapping(address => LP) internal lpInfo;
```

**NEW state for LP-specific drawing data:**
```solidity
struct LPDrawingState {
    uint256 lpPoolTotal;        // FROM DrawingState
    uint256 lpEarnings;         // FROM DrawingState  
    uint256 pendingDeposits;    // FROM DrawingState
    uint256 pendingWithdrawals; // FROM DrawingState
}

mapping(uint256 => LPDrawingState) internal lpDrawingState;
mapping(uint256 => uint256) public drawingAccumulator; // MOVED from main contract
```

### Functions Migration
**FROM Jackpot.sol:**
- `lpDeposit()` (lines 406-439)
- `initiateWithdraw()` (lines 456-482) 
- `finalizeWithdraw()` (lines 496-513)
- `getLpInfo()` (lines 717-719)
- `getDrawingAccumulator()` (lines 713-715)

### New Interface Functions
```solidity
interface IJackpotLPManager {
    function updateEarnings(uint256 drawingId, uint256 earnings) external onlyAuthorized;
    function processDrawingComplete(
        uint256 drawingId, 
        uint256 userWinnings,
        uint256 currentAccumulator
    ) external onlyAuthorized returns (uint256 newLPValue, uint256 newAccumulator);
    function getLPPoolValue(uint256 drawingId) external view returns (uint256);
    function initializeDrawingLP(uint256 drawingId, uint256 initialLPValue) external onlyAuthorized;
    function requestUSDCTransfer(address to, uint256 amount) external onlyAuthorized;
}
```

---

## 3. Core Jackpot Contract (Modified)

### Modified DrawingState
**REMOVE LP fields from current DrawingState:**
```solidity
struct CoreDrawingState {
    uint256 prizePool;          // Keep - source of truth
    uint256 globalTicketsBought; // Keep
    uint8 ballMax;              // Keep
    uint8 bonusballMax;         // Keep  
    uint256 drawingTime;        // Keep
    uint256 winningTicket;      // Keep
    bool jackpotLock;           // Keep - source of truth
    // REMOVED: lpPoolTotal, lpEarnings, pendingDeposits, pendingWithdrawals
}
```

### New State Variables
```solidity
JackpotTicketNFT public ticketNFT;
JackpotLPManager public lpManager;
```

### Modified Functions

#### buyTickets() Refactor
**BEFORE (lines 301-327):**
- Full ticket validation, NFT minting, and LP earnings update in one function

**AFTER:**
```solidity
function buyTickets(...) external nonReentrant returns (uint256[] memory ticketIds) {
    _validateBuyTicketInputs(_tickets, _recipient, _referrers, _referralSplitBps);
    
    uint256 numTicketsBought = _tickets.length;
    uint256 ticketsValue = numTicketsBought * ticketPrice;
    (uint256 referralFeeTotal, bytes32 referralSchemeId) = _validateAndTrackReferrals(...);

    usdc.transferFrom(msg.sender, address(this), ticketsValue);

    // NEW: Call LP Manager to update earnings
    lpManager.updateEarnings(currentDrawingId, ticketsValue - referralFeeTotal);
    
    // NEW: Process tickets and mint NFTs via NFT contract
    CoreDrawingState storage currentDrawingState = drawingState[currentDrawingId];
    ticketIds = _validateAndStoreTicketsWithNFTContract(
        currentDrawingState, 
        _tickets, 
        _recipient, 
        referralSchemeId, 
        _source
    );

    currentDrawingState.globalTicketsBought += numTicketsBought;
    emit TicketOrderProcessed(msg.sender, _recipient, currentDrawingId, numTicketsBought, ticketsValue - referralFeeTotal, referralFeeTotal);
}
```

#### claimWinnings() Refactor
**BEFORE (lines 344-373):**
- Direct NFT ownership checks and burning

**AFTER:**
```solidity
function claimWinnings(uint256[] memory _userTicketIds) external nonReentrant {
    if (_userTicketIds.length == 0) revert JackpotErrors.NoTicketsToClaim();
    if (!ticketNFT.validateTicketOwnership(_userTicketIds, msg.sender)) revert JackpotErrors.NotTicketOwner();
    
    uint256 totalClaimAmount = 0;
    for (uint256 i = 0; i < _userTicketIds.length; i++) {
        uint256 ticketId = _userTicketIds[i];
        TrackedTicket memory ticketInfo = ticketNFT.getTicketInfo(ticketId);
        
        if (ticketInfo.drawingId >= currentDrawingId) revert JackpotErrors.TicketFromFutureDrawing();

        uint256 tierId = _calculateTicketTierId(ticketInfo.ticket, drawingState[ticketInfo.drawingId].winningTicket, normalBallMax);
        ticketNFT.burnTicket(ticketId); // NEW: NFT contract handles burning
        
        uint256 winningAmount = payoutCalculator.getTierPayout(ticketInfo.drawingId, tierId);
        uint256 referrerShare = _payReferrersWinnings(ticketInfo.referralScheme, winningAmount);
        
        totalClaimAmount += winningAmount - referrerShare;
        emit TicketWinningsClaimed(...);
    }

    usdc.transfer(msg.sender, totalClaimAmount);
}
```

#### scaledEntropyCallback() Refactor
**BEFORE (lines 587-613):**
- Direct manipulation of LP fields in DrawingState

**AFTER:**
```solidity
function scaledEntropyCallback(
    bytes32,
    uint8[][] memory _randomNumbers,
    bytes memory
) external onlyEntropy {
    CoreDrawingState storage currentDrawingState = drawingState[currentDrawingId];
    if (!currentDrawingState.jackpotLock) revert JackpotErrors.JackpotNotLocked();

    (uint256 winningNumbers, uint256 drawingUserWinnings) = _calculateDrawingUserWinnings(currentDrawingState, _randomNumbers);

    currentDrawingState.winningTicket = winningNumbers;
    
    // NEW: Call LP Manager to process drawing completion and get new LP value
    (uint256 newLPValue, uint256 newAccumulator) = lpManager.processDrawingComplete(
        currentDrawingId,
        drawingUserWinnings,
        drawingAccumulator[currentDrawingId - 1] // Pass current accumulator
    );

    _setNewDrawingState(newLPValue, currentDrawingState.drawingTime + drawingDurationInSeconds);
    emit JackpotSettled(currentDrawingId - 1, currentDrawingState.globalTicketsBought, drawingUserWinnings, _randomNumbers[1][0], winningNumbers, newAccumulator);
}
```

---

## DrawingState Distribution

### CoreDrawingState (Main Contract)
```solidity
struct CoreDrawingState {
    uint256 prizePool;          // SOURCE OF TRUTH - calculated from LP pool
    uint256 globalTicketsBought;
    uint8 ballMax;
    uint8 bonusballMax;
    uint256 drawingTime;
    uint256 winningTicket;
    bool jackpotLock;           // SOURCE OF TRUTH - controls all operations
}
```

### LPDrawingState (LP Manager)
```solidity
struct LPDrawingState {
    uint256 lpPoolTotal;        // LP's view of pool size
    uint256 lpEarnings;         // Accumulated from ticket sales
    uint256 pendingDeposits;    // Queued deposits
    uint256 pendingWithdrawals; // Queued withdrawals in shares
}
```

### Data Synchronization
- **Prize pool** calculated by LP Manager, pushed to main contract during drawing setup
- **Jackpot lock** state queried by LP Manager before allowing deposits/withdrawals
- **Drawing completion** triggers LP Manager to calculate new accumulator and LP value

---

## Authorization & Access Control

### Authorization Pattern
```solidity
// In all contracts:
mapping(address => bool) public authorizedContracts;

modifier onlyAuthorized() {
    require(authorizedContracts[msg.sender] || msg.sender == owner(), "Unauthorized");
    _;
}
```

### Contract Relationships
```
Main Jackpot ←→ LP Manager (bidirectional auth)
Main Jackpot  →  NFT Contract (unidirectional auth)
```

### USDC Transfer Pattern
```solidity
// In LP Manager:
function requestUSDCTransfer(address to, uint256 amount) external onlyAuthorized {
    // LP Manager requests main contract to execute transfer
    IJackpotTreasury(jackpotAddress).executeTransfer(to, amount);
}

// In Main Contract:
function executeTransfer(address to, uint256 amount) external onlyAuthorized {
    usdc.transfer(to, amount);
}
```

---

## User Flow Changes

### Ticket Purchase Flow
```
1. User approves USDC to Main Contract
2. User calls Main.buyTickets()
3. Main validates tickets & collects USDC 
4. Main calls LPManager.updateEarnings(drawingId, earnings)
5. Main calls TicketNFT.mintTicket() for each ticket
6. Main emits TicketOrderProcessed event
```

### LP Deposit Flow
```
1. User approves USDC to Main Contract
2. User calls Main.lpDeposit() [proxy function]
3. Main calls LPManager.lpDeposit()
4. LPManager calls Main.executeTransfer() to move USDC
5. LPManager processes deposit and updates state
```

### LP Withdrawal Flow
```
1. User calls Main.initiateWithdraw() [proxy function]
2. Main calls LPManager.initiateWithdraw()
3. LPManager processes withdrawal request
4. User calls Main.finalizeWithdraw() [proxy function]
5. Main calls LPManager.finalizeWithdraw()
6. LPManager calls Main.executeTransfer() to send USDC to user
```

### Winnings Claim Flow
```
1. User calls Main.claimWinnings()
2. Main calls TicketNFT.validateTicketOwnership()
3. Main calls TicketNFT.burnTicket() for each ticket
4. Main calculates winnings and processes referrals
5. Main transfers USDC directly to user
```

---

## Detailed Code Migration

### JackpotTicketNFT.sol

#### State (FROM Jackpot.sol)
```solidity
// Lines 52-56:
struct UserTickets {
    uint256 totalTicketsBought;
    mapping(uint256 => uint256) ticketIds;
    mapping(uint256 => uint256) indexOfTicketId;
}

// Lines 58-62:  
struct TrackedTicket {
    uint256 drawingId;
    uint256 ticket;
    bytes32 referralScheme;
}

// Lines 201-202:
mapping(address => mapping(uint256 => UserTickets)) internal userTickets;
mapping(uint256 => TrackedTicket) public tickets;
```

#### Functions (FROM Jackpot.sol)
```solidity
// Lines 733-737: getUserTickets() - EXACT COPY
// Lines 752-759: name(), symbol(), tokenURI() - EXACT COPY
// Lines 975-1001: _beforeTokenTransfer(), _afterTokenTransfer() - EXACT COPY
```

#### New Functions
```solidity
function mintTicket(
    address recipient, 
    uint256 ticketId, 
    uint256 drawingId,
    uint256 packedTicket, 
    bytes32 referralScheme
) external onlyAuthorized {
    _mint(recipient, ticketId);
    
    tickets[ticketId] = TrackedTicket({
        drawingId: drawingId,
        ticket: packedTicket,
        referralScheme: referralScheme
    });
    
    UserTickets storage userDrawingTickets = userTickets[recipient][drawingId];
    uint256 userTicketCount = userDrawingTickets.totalTicketsBought;
    
    userDrawingTickets.ticketIds[userTicketCount] = ticketId;
    userDrawingTickets.indexOfTicketId[ticketId] = userTicketCount;
    userDrawingTickets.totalTicketsBought = userTicketCount + 1;
}

function burnTicket(uint256 ticketId) external onlyAuthorized returns (address owner) {
    owner = ownerOf(ticketId);
    _burn(ticketId);
}

function validateTicketOwnership(uint256[] memory ticketIds, address claimant) external view returns (bool) {
    for (uint256 i = 0; i < ticketIds.length; i++) {
        if (ownerOf(ticketIds[i]) != claimant) return false;
    }
    return true;
}
```

### JackpotLPManager.sol

#### State (FROM Jackpot.sol)
```solidity
// Lines 83-98:
struct DepositInfo { uint256 amount; uint256 drawingId; }
struct WithdrawalInfo { uint256 amountInShares; uint256 drawingId; }
struct LP {
    uint256 consolidatedShares;
    DepositInfo lastDeposit;
    WithdrawalInfo pendingWithdrawal;
    uint256 claimableWithdrawals;
}

// Line 208:
mapping(address => LP) internal lpInfo;

// Line 211: MOVED HERE
mapping(uint256 => uint256) public drawingAccumulator;
```

#### New State
```solidity
struct LPDrawingState {
    uint256 lpPoolTotal;
    uint256 lpEarnings;
    uint256 pendingDeposits;
    uint256 pendingWithdrawals;
}

mapping(uint256 => LPDrawingState) internal lpDrawingState;
IJackpot public jackpotContract;
IERC20 public usdc; // Reference for transfer requests
```

#### Functions (FROM Jackpot.sol)
```solidity
// Lines 406-439: lpDeposit() - MODIFIED to call main contract for USDC transfers
// Lines 456-482: initiateWithdraw() - MODIFIED for new state structure
// Lines 496-513: finalizeWithdraw() - MODIFIED to call main contract for USDC transfers  
// Lines 717-719: getLpInfo() - EXACT COPY
// Lines 713-715: getDrawingAccumulator() - EXACT COPY
```

#### New Functions

function processDrawingComplete(
    uint256 drawingId,
    uint256 userWinnings, 
    uint256 currentAccumulator
) external onlyAuthorized returns (uint256 newLPValue, uint256 newAccumulator) {
    LPDrawingState storage currentLP = lpDrawingState[drawingId];
    
    uint256 postDrawLpValue = currentLP.lpPoolTotal + currentLP.lpEarnings - userWinnings;
    newAccumulator = (currentAccumulator * postDrawLpValue) / currentLP.lpPoolTotal;
    drawingAccumulator[drawingId] = newAccumulator;
    
    uint256 withdrawals = currentLP.pendingWithdrawals * newAccumulator / PRECISE_UNIT;
    newLPValue = postDrawLpValue + currentLP.pendingDeposits - withdrawals;
}

function initializeDrawingLP(uint256 drawingId, uint256 initialLPValue) external onlyAuthorized {
    lpDrawingState[drawingId] = LPDrawingState({
        lpPoolTotal: initialLPValue,
        pendingDeposits: 0,
        pendingWithdrawals: 0
    });
}
```

### Core Jackpot.sol (Modified)

#### Removed Code Sections
- **Lines 83-98**: LP structs → MOVED to LP Manager  
- **Lines 201, 208**: userTickets, lpInfo mappings → MOVED to respective contracts
- **Lines 211**: drawingAccumulator → MOVED to LP Manager
- **Lines 406-513**: LP functions → MOVED to LP Manager
- **Lines 717-719, 733-737**: View functions → MOVED to respective contracts
- **Lines 975-1001**: NFT transfer hooks → MOVED to NFT contract

#### Modified Code Sections

**DrawingState struct (lines 39-56) BECOMES:**
```solidity
struct CoreDrawingState {
    uint256 prizePool;
    uint256 globalTicketsBought;
    uint8 ballMax;
    uint8 bonusballMax;
    uint256 drawingTime;
    uint256 winningTicket;
    bool jackpotLock;
    // REMOVED: lpPoolTotal, lpEarnings, pendingDeposits, pendingWithdrawals
}
```

**_setNewDrawingState() (lines 771-795) BECOMES:**
```solidity
function _setNewDrawingState(uint256 _newLpValue, uint256 _nextDrawingTime) internal {
    currentDrawingId++;

    CoreDrawingState storage newDrawingState = drawingState[currentDrawingId];
    uint256 newPrizePool = _newLpValue * (PRECISE_UNIT - reserveRatio) / PRECISE_UNIT;
    
    newDrawingState.prizePool = newPrizePool;
    newDrawingState.globalTicketsBought = 0;
    newDrawingState.ballMax = normalBallMax;
    newDrawingState.drawingTime = _nextDrawingTime;
    newDrawingState.jackpotLock = false;
    // REMOVED: LP field assignments

    uint256 combosPerBonusball = Combinations.choose(normalBallMax, 5);
    uint256 minNumberTickets = newPrizePool * PRECISE_UNIT / ((PRECISE_UNIT - lpEdgeTarget) * ticketPrice);
    uint8 newBonusball = uint8(Math.max(bonusballMin, Math.ceilDiv(minNumberTickets, combosPerBonusball)));
    newDrawingState.bonusballMax = newBonusball;
    
    drawingEntries[currentDrawingId].init(normalBallMax, newBonusball, 5);
    payoutCalculator.setDrawingTierInfo(currentDrawingId);
    
    // NEW: Initialize LP state in LP Manager
    lpManager.initializeDrawingLP(currentDrawingId, _newLpValue);

    emit NewDrawingInitialized(currentDrawingId, _newLpValue, newPrizePool, newBonusball, _nextDrawingTime);
}
```

#### New Proxy Functions for User Interface
```solidity
// Maintain existing user API while delegating to LP Manager
function lpDeposit(uint256 _amountToDeposit) external nonReentrant {
    if (drawingState[currentDrawingId].jackpotLock) revert JackpotErrors.JackpotLocked();
    usdc.transferFrom(msg.sender, address(this), _amountToDeposit);
    lpManager.processDeposit(msg.sender, _amountToDeposit, currentDrawingId);
}

function initiateWithdraw(uint256 _amountToWithdrawInShares) external {
    if (drawingState[currentDrawingId].jackpotLock) revert JackpotErrors.JackpotLocked();
    lpManager.processWithdrawInitiation(msg.sender, _amountToWithdrawInShares, currentDrawingId);
}

function finalizeWithdraw() external nonReentrant {
    uint256 withdrawAmount = lpManager.processWithdrawFinalization(msg.sender, currentDrawingId);
    usdc.transfer(msg.sender, withdrawAmount);
}

// Treasury function for authorized contracts
function executeTransfer(address to, uint256 amount) external onlyAuthorized {
    usdc.transfer(to, amount);
}
```

---

## Implementation Order

1. **Create JackpotTicketNFT contract** - test NFT functionality independently
2. **Create JackpotLPManager contract** - test LP logic independently  
3. **Modify main Jackpot contract** - integrate with both contracts
4. **Deploy all three contracts** - set authorization relationships
5. **Test end-to-end flows** - ensure user experience unchanged

## Risk Mitigation

### Security Considerations
- **Single USDC custodian**: Main contract is only entity that can transfer USDC
- **Authorization validation**: All cross-contract calls use `onlyAuthorized` modifier
- **State consistency**: Drawing lock state synchronized across contracts
- **Reentrancy protection**: Maintained in user-facing functions

### Deployment Considerations  
- **Initialization order**: Deploy NFT + LP Manager first, then main contract with their addresses
- **Authorization setup**: Set authorized contract addresses immediately after deployment
- **Migration path**: Can deploy new system alongside old system for testing

This specification provides a clear migration path to achieve the required contract size reduction while maintaining security and user experience.

---

## Implementation Plan

### Phase 1: Foundation Setup (Days 1-2)

#### 1.1 Create Base Interfaces and Errors
- **Task**: Create interfaces for all three contracts
  - `IJackpotTicketNFT.sol` 
  - `IJackpotLPManager.sol`
  - `IJackpotTreasury.sol` (for executeTransfer function)
- **Task**: Extract shared errors to `JackpotErrors.sol` if not already done
- **Task**: Create authorization base contract or library for `onlyAuthorized` modifier

#### 1.2 Create JackpotTicketNFT Contract
- **Task**: Implement basic ERC-721 with Solady base
- **Task**: Add UserTickets and TrackedTicket state management
- **Task**: Implement `mintTicket()`, `burnTicket()`, `validateTicketOwnership()` functions
- **Task**: Copy transfer hook logic from original contract (lines 975-1001)
- **Task**: Add comprehensive unit tests for NFT functionality

**Verification**: 
- NFT contract compiles and is under size limit
- All NFT operations work independently
- Transfer hooks properly maintain UserTickets mappings

### Phase 2: LP Manager Development (Days 3-4)

#### 2.1 Create JackpotLPManager Contract
- **Task**: Implement LP structs and LPDrawingState
- **Task**: Move drawingAccumulator mapping to LP Manager
- **Task**: Implement core LP functions: `lpDeposit()`, `initiateWithdraw()`, `finalizeWithdraw()`
- **Task**: Implement new interface functions: `updateEarnings()`, `processDrawingComplete()`
- **Task**: Add treasury interaction pattern with main contract

#### 2.2 LP Manager Integration Logic
- **Task**: Implement `initializeDrawingLP()` for drawing setup
- **Task**: Implement accumulator calculation in `processDrawingComplete()`
- **Task**: Add `requestUSDCTransfer()` mechanism for withdrawals
- **Task**: Create comprehensive unit tests for LP operations

**Verification**:
- LP Manager compiles and is under size limit  
- All LP mathematical calculations work correctly
- Cross-contract transfer requests function properly

### Phase 3: Core Contract Refactoring (Days 5-7)

#### 3.1 Modify DrawingState Structure
- **Task**: Remove LP fields from DrawingState struct (lines 39-56)
- **Task**: Update all functions that reference removed fields
- **Task**: Add contract references: `ticketNFT` and `lpManager` state variables

#### 3.2 Refactor buyTickets() Function
- **Task**: Extract NFT minting logic, replace with `ticketNFT.mintTicket()` calls
- **Task**: Replace direct LP earnings updates with `lpManager.updateEarnings()` calls  
- **Task**: Modify `_validateAndStoreTickets()` to work with NFT contract
- **Task**: Ensure all events still emit correctly

#### 3.3 Refactor claimWinnings() Function
- **Task**: Replace `ownerOf()` checks with `ticketNFT.validateTicketOwnership()`
- **Task**: Replace `_burn()` calls with `ticketNFT.burnTicket()` calls
- **Task**: Maintain all existing validation and calculation logic

#### 3.4 Refactor Drawing Execution
- **Task**: Modify `scaledEntropyCallback()` to use `lpManager.processDrawingComplete()`
- **Task**: Update `_setNewDrawingState()` to call `lpManager.initializeDrawingLP()`
- **Task**: Ensure drawing accumulator updates happen in LP Manager

#### 3.5 Add Proxy Functions
- **Task**: Create `lpDeposit()`, `initiateWithdraw()`, `finalizeWithdraw()` proxy functions
- **Task**: Implement `executeTransfer()` treasury function with proper authorization
- **Task**: Add contract authorization setup functions

**Verification**:
- Main contract compiles and is under 24KB size limit
- All existing function signatures preserved for backward compatibility
- Cross-contract communication works correctly

### Phase 4: Integration Testing (Days 8-9)

#### 4.1 Contract Authorization Setup
- **Task**: Deploy all three contracts to test network
- **Task**: Set authorization relationships between contracts
- **Task**: Verify `onlyAuthorized` modifiers work correctly

#### 4.2 End-to-End Flow Testing  
- **Task**: Test complete ticket purchase flow (USDC approval → ticket minting)
- **Task**: Test complete LP deposit flow (USDC handling → share calculation)
- **Task**: Test complete drawing execution (random numbers → payouts → next drawing)
- **Task**: Test winnings claim flow (ownership validation → USDC transfer)
- **Task**: Test LP withdrawal flow (share conversion → USDC transfer)

#### 4.3 Edge Case Testing
- **Task**: Test drawing lock synchronization across contracts
- **Task**: Test authorization failure scenarios
- **Task**: Test large batch operations (many tickets/claims)
- **Task**: Test cross-drawing LP operations (consolidation logic)

**Verification**:
- All existing tests pass with minimal modifications
- Gas costs remain reasonable for all operations
- No security vulnerabilities introduced

### Phase 5: Migration and Deployment (Days 10-11)

#### 5.1 Production Deployment Strategy
- **Task**: Create deployment scripts for all three contracts
- **Task**: Create authorization setup scripts  
- **Task**: Create migration verification scripts
- **Task**: Plan deployment order and timing

#### 5.2 Test Environment Validation
- **Task**: Deploy to staging environment with production-like data
- **Task**: Run comprehensive test suite against deployed contracts
- **Task**: Verify contract size limits met on all networks
- **Task**: Performance test all user flows

#### 5.3 Documentation and Handoff
- **Task**: Update contract documentation for new architecture
- **Task**: Create deployment runbook
- **Task**: Update frontend integration guides if needed
- **Task**: Create monitoring/alerting for new contracts

**Verification**:
- All contracts verified on block explorers
- Integration tests pass on staging environment
- Documentation accurately reflects new architecture

### Risk Mitigation Steps

#### Security Checkpoints
- **After Phase 1**: NFT contract security audit - ensure no privilege escalation
- **After Phase 2**: LP Manager mathematical verification - ensure accumulator calculations correct
- **After Phase 3**: Main contract integration review - ensure no broken authorization flows
- **After Phase 4**: Full system security review - ensure no cross-contract vulnerabilities

#### Rollback Plan
- **Fallback**: Keep original contract deployable in case of critical issues
- **Data migration**: Plan for migrating existing tickets/LP positions if needed
- **Timeline buffer**: Add 2-3 days buffer for unexpected issues

### Success Criteria
- ✅ Main Jackpot contract under 24KB (target: ~18KB)
- ✅ All existing functionality preserved
- ✅ No breaking changes to user-facing APIs
- ✅ Gas costs remain within reasonable bounds
- ✅ All tests pass with new architecture
- ✅ Security properties maintained or improved

**Estimated Timeline**: 11 days total with 2-3 day buffer = **~2 weeks**