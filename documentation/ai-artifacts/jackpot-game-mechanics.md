# Jackpot Game Mechanics

## Overview
The Jackpot contract is a decentralized jackpot system where players purchase tickets as ERC-721 NFTs. Each ticket contains 5 normal numbers and 1 bonusball number. The game features tiered prize payouts based on how many numbers match the winning combination.

## Ticket Structure

### Ticket Format
- **Normal Numbers**: Players select 5 numbers from a range of 1 to `normalBallMax` (configurable)
- **Bonusball**: Players select 1 bonusball number from a range of 1 to `bonusballMax` (dynamically calculated per drawing)
- **Data Structure**: Each ticket is represented as a `Ticket` struct:
  ```solidity
  struct Ticket {
      uint8[] normals;  // Array of 5 normal numbers
      uint8 bonusball;  // Single bonusball number
  }
  ```

### Ticket Validation
- Normal numbers must be exactly 5 numbers within the valid range
- Bonusball must be within the current drawing's bonusball range
- Each ticket becomes an ERC-721 NFT that can be transferred or traded

## Prize Tier System

The game has **12 prize tiers** based on the number of matching normal numbers (0-5) and whether the bonusball matches.

### Tier ID Formula
```
tierId = matches * 2 + (bonusball_match ? 1 : 0)
```

### Prize Tier Table

| Tier ID | Normal Matches | Bonusball Match | Description | Prize Level |
|---------|----------------|-----------------|-------------|-------------|
| 0 | 0 | No | No matches | No prize |
| 1 | 0 | Yes | Bonusball only | Small prize |
| 2 | 1 | No | 1 normal match | Small prize |
| 3 | 1 | Yes | 1 normal + bonusball | Small prize |
| 4 | 2 | No | 2 normal matches | Medium prize |
| 5 | 2 | Yes | 2 normal + bonusball | Medium prize |
| 6 | 3 | No | 3 normal matches | Large prize |
| 7 | 3 | Yes | 3 normal + bonusball | Large prize |
| 8 | 4 | No | 4 normal matches | Very large prize |
| 9 | 4 | Yes | 4 normal + bonusball | Very large prize |
| 10 | 5 | No | 5 normal matches | Near jackpot |
| 11 | 5 | Yes | **JACKPOT** (5 normal + bonusball) | **Maximum prize** |

## Ball Range Determination

### Normal Ball Range (Fixed)
- **Configuration**: Set at contract deployment via `normalBallMax` parameter
- **Range**: 1 to `normalBallMax` (e.g., 1-69 similar to traditional lotteries)
- **Immutable**: Remains constant throughout the contract's lifetime

### Bonusball Range (Dynamic)
The bonusball range is **dynamically calculated** for each drawing based on the LP pool size to ensure economic sustainability.

#### Calculation Formula
```solidity
uint256 combosPerBonusball = Combinations.choose(normalBallMax, 5);
uint256 minNumberTickets = newPrizePool * PRECISE_UNIT / ((PRECISE_UNIT - lpEdgeTarget) * ticketPrice);
uint8 newBonusball = uint8(Math.max(bonusballMin, minNumberTickets / combosPerBonusball));
```

#### Formula Breakdown
1. **Calculate Normal Combinations**: `C(normalBallMax, 5)` - total possible combinations of 5 normal numbers
2. **Determine Minimum Tickets**: Based on prize pool size and LP profitability requirements
3. **Calculate Bonusball Range**: `max(bonusballMin, minTickets / normalCombos)`

#### Economic Logic
- Larger prize pools → higher bonusball range → more total combinations → lower individual win probability
- Ensures sufficient ticket sales to maintain the LP edge target
- Prevents situations where prize pools are too large relative to ticket sales

## Ticket Issuance and Limits

### Maximum Theoretical Tickets
The system calculates a theoretical maximum based on bit vector limitations:

```solidity
uint256 maxAllowableTickets = Combinations.choose(normalBallMax, 5) * (255 - normalBallMax);
```

**Constraint Explanation**:
- Uses 255 as the maximum number that can be packed in a uint256 bit vector
- Total combinations = normal combinations × available bonusball numbers

### LP Pool Cap
The maximum LP pool size constrains the total prize pool:

```solidity
uint256 maxPrizePool = maxAllowableTickets * ticketPrice * (PRECISE_UNIT - lpEdgeTarget) / PRECISE_UNIT;
uint256 lpPoolCap = maxPrizePool * PRECISE_UNIT / (PRECISE_UNIT - reserveRatio);
```

### Duplicate Ticket Handling
- **Allowed**: Multiple players can buy identical number combinations
- **Tracking**: All tickets tracked in a trie structure for efficient winner counting
- **Prize Pool Impact**: 
  - First instance of a combination: Full ticket price contributes to prize pool
  - Duplicate instances: Only `(1 - lpEdgeTarget) * ticketPrice` added to prize pool
  - **Reason**: Maintains LP profitability while allowing duplicate purchases

## Payout Determination

### Prize Pool Calculation
Each drawing's prize pool is derived from the LP pool:

```solidity
uint256 newPrizePool = lpPoolTotal * (PRECISE_UNIT - reserveRatio) / PRECISE_UNIT;
```

**Components**:
- **lpPoolTotal**: Total liquidity provider deposits
- **reserveRatio**: Percentage held in reserve (e.g., 20%)
- **Available Prize Pool**: 80% of LP pool if reserve ratio is 20%

### Tier Allocation System
Prize distribution is controlled by a configurable `tierWeights[12]` array:

- **Requirement**: All tier weights must sum to `PRECISE_UNIT` (1e18 = 100%)
- **Flexibility**: Allows customization of prize distribution (e.g., larger jackpots vs. more smaller prizes)
- **Example Distribution**:
  ```
  tierWeights[11] = 0.5e18;  // 50% to jackpot tier
  tierWeights[10] = 0.2e18;  // 20% to 5-match tier
  tierWeights[9]  = 0.15e18; // 15% to 4-match + bonusball
  // ... remaining 15% distributed across other tiers
  ```

### Individual Payout Calculation
For each winning tier:

```solidity
uint256 totalWinners = expectedWinners + actualWinners;
uint256 tierAllocationInUSDC = (prizePool * tierAllocation) / PRECISE_UNIT;
uint256 tierPayout = tierAllocationInUSDC / totalWinners;
```

**Variables**:
- **expectedWinners**: Theoretical winners based on probability mathematics
- **actualWinners**: Actual number of winning tickets sold for this tier
- **tierAllocation**: Percentage of prize pool allocated to this tier
- **tierPayout**: USDC amount each winning ticket receives

### Expected Winners Formula
Calculates theoretical number of winners for each tier:

```solidity
function _calculateTierTotalWinningCombos(uint256 matches, uint8 bonusballMax, bool bonusballMatch) {
    if (bonusballMatch) {
        // With bonusball match: C(5, matches) * C(normalBallMax-5, 5-matches)
        return Combinations.choose(5, matches) * Combinations.choose(normalBallMax - 5, 5 - matches);
    } else {
        // Without bonusball match: same calculation * (bonusballMax - 1)
        return Combinations.choose(5, matches) * Combinations.choose(normalBallMax - 5, 5 - matches) * (bonusballMax - 1);
    }
}
```

**Mathematical Logic**:
- **With Bonusball**: Must match specific bonusball number
- **Without Bonusball**: Can have any of the other `(bonusballMax - 1)` bonusball numbers

## Drawing Process

### Phase 1: Ticket Sales
- **Duration**: Configurable `drawingDurationInSeconds`
- **Purchases**: Players buy tickets via `buyTickets()` function
- **State**: Drawing remains unlocked, tickets can be purchased
- **NFT Minting**: Each ticket becomes an ERC-721 token

### Phase 2: Drawing Execution
- **Trigger**: Owner calls `runJackpot(bytes32 _userRandomNumber)`
- **Requirements**: 
  - Drawing time must have passed
  - Sufficient ETH provided for entropy provider fees
- **Actions**:
  - Locks the current drawing (`jackpotLock = true`)
  - Requests randomness from entropy provider
  - Prevents further ticket purchases

### Phase 3: Random Number Generation
- **Provider**: External `ScaledEntropyProvider` contract
- **Request**: 5 normal numbers + 1 bonusball number
- **Security**: Combines user-provided randomness with external entropy
- **Callback**: Results delivered to `scaledEntropyCallback()`

### Phase 4: Settlement
Executed in `scaledEntropyCallback()`:

1. **Winner Calculation**: Count winning tickets for each tier using trie structure
2. **Payout Calculation**: Determine individual payouts based on tier allocations
3. **LP Pool Update**: Calculate new LP pool value after prize payouts
4. **Next Drawing Setup**: Create new drawing state with updated parameters
5. **Drawing ID Increment**: Move to next drawing

### Phase 5: Claims
- **Process**: Winners call `claimWinnings(uint256[] ticketIds)`
- **Validation**: Caller must own the NFT tickets
- **Actions**:
  - Burns the NFT tickets
  - Calculates total winnings
  - Processes referral fee sharing
  - Transfers net USDC to winner

## Economic Parameters

### Core Configuration
- **ticketPrice**: Fixed price per ticket in USDC (e.g., $2)
- **drawingDurationInSeconds**: Time between drawings (e.g., 7 days)
- **normalBallMax**: Maximum normal number (e.g., 69)
- **bonusballMin**: Minimum bonusball range (e.g., 26)

### LP Economics
- **lpEdgeTarget**: LP profit margin (e.g., 5% = 500 basis points)
- **reserveRatio**: Percentage of LP pool held in reserve (e.g., 20% = 2000 basis points)
- **lpPoolCap**: Maximum allowable LP pool size

### Fee Structure
- **referralFeeBps**: Percentage of ticket sales paid to referrers
- **referralWinShareBps**: Percentage of winnings shared with referrers
- **protocolFeeBps**: Protocol fee on ticket sales
- **protocolFeeThreshold**: Minimum amount before protocol fees are collected

### Tier Weights
- **tierWeights[12]**: Array defining prize allocation percentages
- **Constraint**: Must sum exactly to `PRECISE_UNIT` (1e18)
- **Purpose**: Controls distribution between jackpot and smaller prizes

## Liquidity Provider Integration

### Revenue Model
LPs earn from ticket sales through the LP edge:
```
LP Earnings = ticketSales * lpEdgeTarget - prizePayout
```

### Share System
- **Deposits**: LPs receive shares based on current accumulator value
- **Earnings**: Share value increases as ticket sales generate revenue
- **Withdrawals**: Shares converted back to USDC at current accumulator rate

### Risk Management
- **Reserve Ratio**: Ensures LP pool can cover large prize payouts
- **Dynamic Bonusball**: Adjusts difficulty to maintain minimum ticket sales
- **Pool Cap**: Prevents excessive concentration of funds

## Security Features

### Randomness
- **External Provider**: Uses dedicated entropy provider contract
- **User Contribution**: Additional randomness from user input
- **Verifiable**: On-chain verification of random number generation

### Access Controls
- **Owner Functions**: Drawing execution restricted to contract owner
- **Entropy Callback**: Only entropy provider can call settlement function
- **Ticket Ownership**: Only NFT owners can claim winnings

### Economic Security
- **Reentrancy Protection**: All external calls protected
- **Integer Overflow**: Uses SafeMath operations
- **Balance Validation**: Ensures sufficient funds before transfers

## Game Theory Considerations

### Player Incentives
- **Expected Value**: Negative due to LP edge (like traditional lotteries)
- **Jackpot Growth**: Larger pools attract more players
- **Referral System**: Incentivizes player acquisition

### LP Incentives
- **Guaranteed Edge**: Mathematical advantage over time
- **Scalable Returns**: Larger pools generate more revenue
- **Risk Management**: Reserve ratio protects against large payouts

### System Sustainability
- **Self-Balancing**: Dynamic bonusball adjusts to maintain profitability
- **Continuous Operation**: No manual intervention required for normal operation
- **Transparent Economics**: All parameters and calculations are on-chain and verifiable

This system creates a sustainable, provably fair jackpot with dynamic difficulty adjustment and liquidity provider funding, combining the excitement of traditional lotteries with the transparency and decentralization of blockchain technology.
