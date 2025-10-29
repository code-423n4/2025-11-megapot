# Megapot V2 In-Depth Spec

# NOTE: This spec is this original spec that has since be significantly modified.

## Introduction

Megapot V2 is a decentralized jackpot system with three main components: a **Jackpot contract**, **BridgeManager**, and **ScaledEntropyProvider**. The system allows users to buy jackpot tickets, provides liquidity pool functionality, and supports cross-chain operations.

### Core Jackpot Mechanics

The ticket system allows users to buy tickets with 5 numbers + 1 bonusball, implemented as ERC-721 NFTs for transferability. Each ticket has a unique ID based on drawing ID, bonusball, and numbers, with winners determined by matching numbers to randomly generated winning tickets.

The drawing process follows three phases:
1. **Ticket Sales Phase**: Users buy tickets during open period
2. **Drawing Execution**: `runJackpot()` locks the drawing and requests randomness
3. **Random Number Generation**: External entropy provider generates winning numbers
4. **Settlement**: `scaledEntropyCallback()` processes results, calculates payouts, and sets up next drawing

The prize structure features tiered payouts based on number of matches (0-5) and bonusball match, with the prize pool funded by ticket sales and LP earnings using configurable tier weights.

### Liquidity Provider (LP) System

LPs deposit USDC to fund prize pools and earn from ticket sales (minus referral fees) through a share-based system with time-weighted returns. The LP lifecycle includes: deposit USDC for shares based on current accumulator value, earn portion of ticket sales as revenue, and withdraw by converting shares back to USDC after drawing completion with a three-phase process (initiate → wait for drawing → finalize).

### Cross-Chain Support (BridgeManager)

The BridgeManager enables ticket purchases from other chains and handles cross-chain winning claims while managing user balances across chains. It uses EIP-712 signatures for secure cross-chain operations, tracks user tickets per chain, bridges winnings back to user's origin chain, and handles ticket transfers across chains.

### Economic Model

The system features configurable parameters including ticket price, drawing duration, reserve ratio, LP edge target, referral fees, and protocol fees. Dynamic pricing adjusts bonusball range based on LP pool size to ensure minimum ticket sales needed for sustainable LP returns, with tier payouts calculated dynamically per drawing.

This creates a sustainable, decentralized jackpot where LPs provide liquidity in exchange for a share of ticket sales, while users can participate from multiple chains with provably fair random number generation.

# Jackpot Specification

## Libraries

- https://gist.github.com/kevincharm/150cf6f400155a22cc2f25d3060f954b
- https://github.com/lottopgf/lottopgf-v1-contracts/blob/feature/tiers/contracts/lib/Combinations.sol
- https://github.com/Vectorized/solady/blob/main/src/tokens/ERC721.sol

## Structs

- DrawingState
    - uint256 lpPoolTotal
    - uint256 prizePool
    - uint256 globalTicketsBought
    - uint256 lpEarnings
    - uint256 ballMax
    - uint256 bonusballMax
    - uint256 drawingTime
    - uint256 winningTicket
    - bool jackpotLock
    - bool entropyCallbackLock
    - uint256 pendingDeposits  Note: in usdc
    - uint256 pendingWithdrawals   Note: in shares
- DrawingStateWithTierInfo
    - DrawingState drawingState
    - mapping(uint256⇒TierInfo) tierInfo Note: tierId (matches*2 + {1 if bonusball match}) → TierInfo
- UserTickets
    - uint256 totalTicketsBought
    - mapping(uint256⇒uint256) ticketIds
    - mapping(uint256⇒uint256) indexOfTicketId
- TrackedTicket
    - uint256 drawingId
    - uint256 ticket
    - bytes32 referralScheme
- Ticket
    - uint8[] normals
    - uint8 bonusball
- DrawingEntries
    - Trie trie
    - mapping(uint256=>bool) entries
- UserLPState (note all values will be USDC)
    - uint256 deposits
    - uint256 pendingDeposits
    - uint256 pendingWithdrawals
    - uint256 claimableWithdrawals
- DepositInfo
    - uint256 amount
    - uint256 drawingId
- WithdrawalInfo
    - uint256 amountInShares
    - uint256 drawingId
- LP
    - uint256 consolidatedShares
    - DepositInfo lastDeposit
    - WithdrawalInfo pendingWithdrawal
    - uint256 claimableWithdrawals
- TierInfo
    - uint256 expectedWinners
    - uint256 tierPayout
    - uint256 tierAllocation
- ReferralScheme
    - address[] referrers
    - uint256[] referralSplitBps

## Events

- TicketOrderProcessed
    - buyer indexed address
    - recipient indexed address
    - currentDrawingId indexed uint256
    - numberOfTickets uint256
    - lpEarnings uint256
    - referralFees uint256
- TicketPurchased
    - recipient indexed address
    - currentDrawingId indexed uint256
    - source indexed bytes32 Note: this is used for telemetry purposes
    - userTicketId uint256
    - numbers uint256
    - referralScheme bytes32
- ReferralFeeCollected
    - referrer indexed address
    - amount uint256
- TicketWinningsClaimed
    - userAddress indexed address
    - drawingId indexed uint256
    - userTicketId uint256
    - numbers uint256
    - matchedNormals uint256
    - bonusballMatch bool
    - winningsAmount uint256
- LpDeposited
    - address indexed lpAddress
    - uint256 indexed currentDrawingId
    - uint256 amount
    - uint256 totalPendingDeposits
- LpWithdrawInitiated
    - address indexed lpAddress
    - uint256 indexed currentDrawingId
    - uint256 amount
    - uint256 totalPendingWithdrawals
- LpWithdrawFinalized
    - address indexed lpAddress
    - uint256 indexed currentDrawingId
    - uint256 initialDrawingId
    - uint256 amount
- ReferralFeesClaimed
    - userAddress indexed address
    - amount uint256
- JackpotSettled
    - drawingId indexed uint256
    - totalTicketsSold uint256
    - userWinnings uint256
    - winningBonusball uint8
    - winningNumbers uint256
    - newDrawingAccumulator uint256

## Errors

- JackpotLocked()
- DrawingNotDue()
- InvalidRecipient()
- InvalidTicketCount()
- ReferralSplitLengthMismatch()
- TooManyReferrers()
- ReferralSplitSumInvalid()
- InvalidBonusball()
- TicketAlreadyMinted()
- NoTicketsToClaim()
- NotTicketOwner()
- TicketFromFutureDrawing()
- DepositAmountZero()
- ExceedsPoolCap()
- WithdrawAmountZero()
- InsufficientShares()
- NothingToWithdraw()
- UnauthorizedEntropyCaller()
- EntropyAlreadyCalled()
- JackpotNotLocked()
- ContractAlreadyInitialized()
- ZeroAddress()
- ContractNotInitialized()
- LPDepositsAlreadyInitialized()
- LPDepositsNotInitialized()
- JackpotAlreadyInitialized()
- TicketPurchasesDisabled()
- InvalidTierWeights()

## Constants

- uint256 BASIS_POINTS = 1e4
- uint256 PRECISE_UNIT = 1e18

## State

- From ERC-721
    - _ownerOf mapping(uint256⇒ address)
        - tokenId → owner
    - _balanceOf mapping(address⇒uint256)
- userTickets mapping(address⇒mapping(uint256⇒UserTickets))
    - user address ⇒ drawing ⇒ UserTickets
- tickets mapping(uint256⇒TrackedTicket)
    - ticketId → ticket info
- drawingEntries mapping(uint256⇒DrawingEntries)
    - drawing ⇒ DrawingEntries
- drawingState mapping(uint256 ⇒ DrawingState)
    - drawing ⇒ drawing state
- mapping(address⇒uint256) referralFees
- mapping(address => LP) lpInfo
- mapping(uint256 ⇒ uint256) drawingAccumulator
- uint256[12] tierWeights // Must be 12 elements long (matches(0,1,2,3,4,5) * bonusball(0,1))
- mapping(bytes32=>ReferralScheme) referralSchemes
- currentDrawingId uint256
- drawingDurationInSeconds uint256
- normalBallMax uint8
- bonusballMin uint8
- lpEdgeTarget uint256 // Referral fees are essentially paid out of this edge
- reserveRatio uint256
- referralFeeBps uint256
- referralWinShareBps uint256
- protocolFeeBps uint256
- protocolFeeThreshold uint256
- protocolFeeAddress address
- ticketPrice uint256
- lpPoolCap uint256
- entropy IScaledEntropyProvider
- maxReferrers uint256
- initialized bool
- allowTicketPurchases bool

## Functions

- buyTickets(Ticket[] memory _tickets, address _recipient, address[] memory _referrers, uint256[] memory _referralSplitBps, bytes32 _source) external nonReentrant returns (uint256[] memory ticketIds)
    - numTicketsBought = _tickets.length
    - if allowTicketPurchases is false => revert TicketPurchasesDisabled()
    - if drawingState[currentDrawingId].jackpotLock => revert JackpotLocked()
    - if numTicketsBought == 0 => revert InvalidTicketCount()
    - if _recipient == address(0) => revert InvalidRecipient()
    - if _referrers.length != _referralSplitBps.length => revert ReferralSplitLengthMismatch()
    - if _referrers.length > maxReferrers => revert TooManyReferrers()
    - Calculate ticketsValue: ticketPrice * numTicketsBought
    - Declare referralFeeTotal
    - Declare referralSchemeId
    - if _referrers.length == 0
        - referralFeeTotal = 0
        - referralSchemeId = bytes32(0)
    - else
        - Declare referralSplitBpsSum uint256
        - Calculate referralFeeTotal = ticketsValue * referralFeeBps / BASIS_POINTS
        - referralSchemeId = keccak256(abi.encode(_referrers, _referralSplitBps))
        - Iterate over _referrers
            - Validate that _referrers[i] != address(0)
            - Validate that _referralSplitBps[i] != 0
            - referralFees[_referrers[i]] = referralFeeTotal * _referralSplitBps[i] / BASIS_POINTS
            - referralSplitBpsSum += _referralSplitBps[i]
        - if referralSplitBpsSum != BASIS_POINTS => revert ReferralSplitSumInvalid()
        - if referralSchemes[referralSchemeId].referrers.length == 0
            - referralSchemes[referralSchemeId] = ReferralScheme{referrers: _referrers, referralSplitBps: _referralSplitBps}
    - transfer ticketsValue from msg.sender
    - Get currentDrawingState = drawingState[currentDrawingId]
    - Get drawingEntries = drawingEntries[currentDrawingId]
    - Get UserTickets for drawing, drawingUserTickets = userTickets[_recipient][currentDrawingId]
    - Set userTicketCount = drawingUserTickets.totalTicketsBought
    - Iterate over _tickets indexing on i
        - Set unpackedTicket = _tickets[i]
        - if  unpackedTicket.normals[5] - drawingState.ballMax >= currentDrawingState.bonusballMax => revert InvalidBonusball()
            - When we define the bonusball in _ticket we add the bonusball number to the max normal ball to give it its own range
        - packedTicket = packTicket(unpackedTicket) // Do checks to make sure that normals in range here
        - Create ticketId = uint256(keccak256(abi.encode(currentDrawingId, currentDrawingState.globalTicketsBought + i + 1, packedTicket)))
        - _mint(_recipient, ticketId)
        - drawingUserTickets.ticketIds[userTicketCount + i] = ticketId
        - drawingUserTickets.indexOfTicketId[ticketId] = userTicketCount + i
        - if drawingEntries.entries[packedTicket] // If true means it is a duplicate
            - currentDrawingState.prizePool += ticketPrice * ((BASIS_POINTS - lpEdgeTarget) / BASIS_POINTS)
                - Since an additional ticket is being added to our pool we need to make sure that it still maintains the correct amount of edge
        - else
            - drawingEntries[currentDrawingId].entries[packedTicket] = true
        - drawingEntries[currentDrawingId].trie.insert(packedTicket, 1)
        - tickets[ticketId] = TrackedTicket{ticket: packedTicket, drawingId: currentDrawingId}
    - drawingUserTickets.totalTicketsBought = userTicketCount + numTicketsBought
    - Set currentDrawingState.lpEarnings += ticketsValue - referralFeeTotal
    - currentDrawingState.globalTicketsBought += numTicketsBought
- claimWinnings(uint256[] memory _ticketIds) external nonReentrant
    - if _ticketIds.length == 0 => revert NoTicketsToClaim()
    - Set totalClaimAmount = 0
    - for i in 0.._ticketIds.length-1
        - Get ticketOwner = ownerOf(_ticketIds[i])
        - if msg.sender != ticketOwner => revert NotTicketOwner()
        - Get ticketInfo = tickets[_ticketIds[i]]
        - if ticketInfo.drawingId >= currentDrawingId => revert TicketFromFutureDrawing()
        - Get drawingInfo = drawingState[ticketInfo.drawingId]
        - Calculate tierId for winning ticket
        - _burn(_ticketIds[i])
        - Get winningAmount = drawingInfo.tierInfo[tierId].tierPayout
        - Get referrerShare = _payReferrersWinnings(ticketInfo.referralScheme, winningAmount)
        - totalClaimAmount += winningAmount - referrerShare
    - transfer totalClaimAmount to msg.sender
- claimReferralFees() external nonReentrant
    - Validate that msg.sender has fees to withdraw
    - Set transferAmount = referralFees[msg.sender]
    - delete referralFees[msg.sender]
    - transfer transferAmount to msg.sender
- lpDeposit(uint256 _amountToDeposit) external nonReentrant
    - if drawingState[currentDrawingId].jackpotLock => revert JackpotLocked()
    - if _amountToDeposit == 0 => revert DepositAmountZero()
    - if _amountToDeposit + drawingState[currentDrawingId].lpPoolTotal > lpPoolCap => revert ExceedsPoolCap()
    - transfer USDC from LP
    - if lp.lastDeposit.amount > 0
        - if lp.lastDeposit.drawingId != currentDrawingId
            - calculate new lp.consolidatedShares by calculating the share amount from last deposit and adding to current lp.consolidatedShares
                - lp.consolidatedShares += lp.lastDeposit.amount * PRECISE_UNIT / drawingAccumulator[lp.lastDeposit.drawingId]
                - log this new deposit in lp.lastDeposit
        - else
            - lp.lastDeposit.drawingId += amountToDeposit
    - else
        - update lp.lastDeposit with current deposit information
    - Add amount to drawingState.pendingDeposits
    - emit LpDeposited
- initiateWithdraw(uint256 _amountToWithdrawInShares) external
    - if drawingState[currentDrawingId].jackpotLock => revert JackpotLocked()
    - if _amountToWithdraw == 0 => revert WithdrawAmountZero()
    - Update lp.consolidatedShares in case there is a last deposit from a prior drawing
    if lp.consolidatedShares < amountToWithdrawInShares => revert InsufficientShares()
    - If lp.pendingWithdrawal.drawingId < currentDrawingId
        - lp.claimableWithdrawals += lp.pendingWithdrawal.amountInShares * (drawingAccumulator[lp.pendingWithdrawal.drawingId + 1] / PRECISE_UNIT)
    - Add _amountToWithdrawInShares to lp.pendingWithdrawal.amountInShares
    - Update lp.pendingWithdrawal.drawingId
    - Subtract _amountToWithdrawInShares from lp.consolidatedShares
    - Add _amountToWithdrawInShares to drawingState.pendingWithdrawals
- finalizeWithdraw() external nonReentrant
    - if lp.pendingWithdrawal.amountInShares == 0 && lp.claimableWithdrawals == 0 => revert NothingToWithdraw()
    - withdrawableAmount = lp.claimableWithdrawals
    - if lp.pendingWithdrawal.drawingId < currentDrawingId
        - withdrawableAmount += lp.pendingWithdrawal.amountInShares * (drawingAccumulator[lp.pendingWithdrawal.drawingId + 1] / PRECISE_UNIT)
        - Delete lp.pendingWithdrawal
    - Set lp.claimableWithdrawals = 0
    - transfer withdrawal amount to LP
- runJackpot(bytes32 _userRandomNumber) external payable
    - Get currentDrawingState = drawingState[currentDrawingId]
    - if block.timestamp <= currentDrawingState.drawingTime => revert DrawingNotDue()
    - if currentDrawingState.jackpotLock => revert JackpotLocked()
    - Set currentDrawingState.jackpotLock = true
    - Declare minRange = [1, 1, 1, 1, 1, 1]
    - Declare maxRange = [currentDrawingState.ballMax, currentDrawingState.ballMax, currentDrawingState.ballMax, currentDrawingState.ballMax, currentDrawingState.ballMax, currentDrawingState.bonusballMax]
    - Call IScaledEntropyProvider.requestAndCallbackScaledRandomness{value: fee}(_userRandomNumber, minRange, maxRange, address(this), this.scaledEntropyCallback.selector, context)
- scaledEntropyCallback(bytes32 _request, uint8[] memory _randomNumbers, bytes memory _context) external onlyEntropy
    - Get currentDrawingState = drawingState[currentDrawingId].drawingState
    - if !currentDrawingState.jackpotLock => revert JackpotNotLocked()
    - if currentDrawingState.entropyCallbackLock => revert EntropyAlreadyCalled()
    - Set currentDrawingState.entropyCallbackLock = true
    - Set bonusball = _randomNumbers[_randomNumbers.length - 1]
    - Set winningNumbers = _randomNumbers[0:_randomNumbers.length - 1] to uint256 bitvector
    - Define [totalMatches, dupMatches] = drawingEntries[currentDrawingId].trie.countTierMatchesWithBonusball(winningNumbers)
    - currentDrawingState.winningTicket = winningNumbers
    - Declare drawingUserWinnings = 0
    - Iterate over totalMatches array (we know totalMatches and dupMatches are equal length)
        - tierAllocation = currentDrawingState.tierInfo[i].tierAllocation
        - if tierAllocation > 0
            - totalWinners = currentDrawingState.tierInfo[i].expectedWinners + dupMatches[i]
            - tierAllocationInUSDC = currentDrawingState.prizePool * (tierAllocation/PRECISE_UNIT)
            - tierPayout = tierAllocationInUSDC / totalWinners
            - currentDrawingState.tierInfo[i].tierPayout = tierPayout
            - drawingUserWinnings += totalMatches[i] * tierPayout (round down)
    - postDrawLpValue = currentDrawingState.lpPoolTotal + currentDrawingState.lpEarnings - drawingUserWinnings
    - newAccumulatorValue = drawingAccumulator[currentDrawingId - 1] * postDrawLpValue / currentDrawingState.lpPoolTotal
    - withdrawals = currentDrawingState.pendingWithdrawals * newAccumulatorValue / PRECISE_UNIT
        - pendingWithdrawals is in “shares”
    - newLpValue = postDrawLpValue + currentDrawingState.pendingDeposits - withdrawals
    - _setNewDrawingState(newLpValue, currentDrawingState.drawingTime + drawingDurationInSeconds)
- _setNewDrawingState(uint256 _newLpValue, uint256 _nextDrawingTime) internal
    - newPrizePool = _newLpValue * (PRECISE_UNIT - reserveRatio) / PRECISE_UNIT
    - Initialize drawingState[currentDrawingId + 1]
        - lpPoolTotal = _newLpValue
        - prizePool = newPrizePool
        - globalTicketsBought = 0
        - lpEarnings = 0
        - ballMax = normalBallMax
        - drawingTime = _nextDrawingTime
        - jackpotLock = false
        - entropyCallbackLock = false
        - pendingDeposits = 0
        - pendingWithdrawals = 0
    - combosPerBonusball = Combinations.choose(normalBallMax, 5)
    - minNumberTickets = newPrizePool.mul(PRECISE_UNIT).ceilDiv((PRECISE_UNIT - lpEdgeTarget) * ticketPrice)
    - newBonusball = max(bonusballMin, minNumberTickets.ceilDiv(combosPerBonusball))
    - drawingState[currentDrawingId + 1].bonusball = newBonusball
    - for i in 0..5 (inclusive):
        -  drawingState[currentDrawingId + 1].tierInfo.tierAllocation[i*2] = tierWeights[i]
        -  drawingState[currentDrawingId + 1].tierInfo.tierAllocation[i*2+1] = tierWeights[i+1]
        -  drawingState[currentDrawingId + 1].tierInfo.expectedWinners[i*2] = _calculateTierTotalWinningCombos(i, newBonusball, false)
        -  drawingState[currentDrawingId + 1].tierInfo.expectedWinners[i*2+1] = _calculateTierTotalWinningCombos(i, newBonusball, true)
    - currentDrawingId ++
- _calculateTierTotalWinningCombos(uint256 _matches, uint8 _bonusballMax, bool _bonusballMatch) internal pure returns(uint256)
    - If _bonusballMatch
        - Combinations.choose(5, _matches) * Combinations.choose(normalBallMax - 5, 5 - _matches)
    - else
        - Combinations.choose(5, _matches) * Combinations.choose(normalBallMax - 5, 5 - _matches) * (_bonusballMax - 1)
- _beforeTokenTransfer(address _from, address _to, uint256 _tokenId) internal override
    - if _from != address(0)
        - Get ticketInfo = tickets[_tokenId]
        - Get fromTickets = userTickets[_from][ticketInfo.drawingId]
        - Get idx = fromTickets.indexOfTicketId[_tokenId]
        - Get lastIdx = fromTickets.totalTicketsBought - 1
        - if idx != lastIdx
            - swapId = fromTickets.ticketIds[lastIdx]
            - fromTickets.ticketIds[idx] = swapId
            - fromTickets.indexOfTicketId[swapId] = idx
        - delete fromTickets.ticketIds[lastIdx]
        - delete fromTickets.indexOfTicketId[_tokenId]
        - fromTickets.totalTicketsBought -= 1

- _afterTokenTransfer(address _from, address _to, uint256 _tokenId) internal override
    - if _to != address(0)
        - Get ticketInfo = tickets[_tokenId]
        - Get toTickets = userTickets[_to][ticketInfo.drawingId]
        - newIdx = toTickets.totalTicketsBought
        - toTickets.ticketIds[newIdx] = _tokenId
        - toTickets.indexOfTicketId[_tokenId] = newIdx
        - toTickets.totalTicketsBought += 1
- _payReferrersWinnings(bytes32 _referralScheme, uint256 _winnings) internal returns(uint256)
    - If _referralScheme == bytes32(0) return 0
    - referralScheme = referralSchemes[_referralScheme]
    - referrerWinnings = 0
    - referralWinShare = _winnings * referralWinShareBps / BASIS_POINTS
    - for i in referralScheme.referrers.length
        - referralSplit = referralWinShare * (referralScheme.referralSplitBps[i] / BASIS_POINTS)
        - referralFees[referralScheme.referrer[i]] += referralSplit
    - return referralWinShare
- Admin functions
    - begin
    - setTierWeights
    - setPoolEdgeTarget
        - The target amount of theoretical edge per ticket for the pool (not net of referral fees)
    - setBonusballMin
    - setNormalBallRange(uint256 _normalBallMax) onlyOwner external
        - Validate _normalBallMax > 0
        - maxAllowableTickets = Combinations.choose(_normalBallMax, 5) * (255 - _normalBallMax)
        - maxPrizePool = (maxAllowableTickets * ticketPrice) * (BASIS_POINTS - lpTargetEdge) / BASIS_POINTS
        - Set lpPoolCap = maxPrizePool / (BASIS_POINTS - reserveRatio)
        - Set normalBallMax = _normalBallMax
    - setDrawingDurationInSeconds
    - setReserveRatio
    - setTicketPrice
    - setReferralFeeBps
    - setProtocolFee
    - setProtocolFeeThreshold
    - setProtocolFeeAddress
    - setEntropyProvider
    - setMaxReferrers
- Read Functions
    - getUserTickets(address _userAddress, uint256 _drawingId)
    - getUserLPState(address _userAddress) external (returns UserLPState)
    - getWinningTicket(uint256 _drawingId) external returns(uint256)
    - getTierInfo(uint256 _drawingId) external returns()
    - checkTicketBought(uint256 _drawingId, uint256 _ticket) returns (bool)

# BridgeManager Specification

- Error states for Bridging
- How are fees billed with Relay?
    - Assumption right now is that it’s built into the quote that relayers give
    - https://docs.relay.link/how-it-works/fees

## Structs

- EIP712Domain
    - string name
        - “megapot”
    - string version
        - “1”
    - string chainId
        - "8453”
    - address verifyingContract
        - BridgeManager address
    - bytes32 salt
- UserTickets
    - uint256 totalTicketsBought
    - mapping(uint256⇒uint256) ticketIds
- ClaimWinnings
    - uint256[] ticketIds
    - bridgeInfo bytes

## Events

## State

- userTickets mapping(uint256⇒mapping(address⇒mapping(uint256⇒UserTickets)))
    - chainId ⇒ user address ⇒ drawing ⇒ UserTickets
- userChange mapping(uint256 ⇒ mapping(address⇒uint256))
    - chainId ⇒ user address ⇒ uint256
- IJackpot jackpot

## Functions

- buyTickets(uint256[] memory _tickets, uint256 _chainId, address _recipient, address[] memory _referrers, address[] memory _referralSplitBps, bytes32 source) external nonReentrant
    - Validate that _recipient isn’t address(0)
    - Get ticketPrice from Jackpot contract
    - Get currentDrawingId from Jackpot contract
    - Calculate ticketCost: _tickets.length * ticketPrice
    - usdc.transferFrom(msg.sender, ticketCost)
    - usdc.approve(jackpot.address, ticketCost)
    - Call ticketIds = jackpot.buyTickets(_tickets, _recipient, _referrers, _referralSplitBps, source)
    - Get userTicketsDrawing = userTickets[_chainId][_recipient][currentDrawingId]
    - For ticket in ticketIds:
        - userTicketsDrawing.ticketIds[userTicketsDrawing.totalTicketsBought + i + 1] = ticketIds[i]
    - userTicketsDrawing.totalTicketsBought += ticketIds.length
- claimWinnings(uint256[] memory _ticketIds, bytes memory _bridgeInfo, bytes memory _signature) external nonReentrant
    - Generate EIP-712 message from provided data
    - Recover the signing address
    - For ticket in _ticketIds
        - Validate that signing address is tracked as the ticket owner
        - Delete user ownership of the tickets
    - Snapshot preUsdcBalance = usdc.balanceOf(address(this))
    - Call jackpot.claimWinnings(_ticketIds)
    - Snapshot postUsdcBalance = usdc.balanceOf(address(this))
    - Approve postUsdcBalance - preUsdcBalance amount to bridge service’s contract
    - Call bridging function passing in _bridgeInfo
- claimTicket(uint256 _ticketId, address _recipient, bytes memory _signature) external nonReentrant
    - Generate EIP-712 message from provided data
    - Recover the signing address
    - For ticket in _ticketIds
        - Validate that signing address is tracked as the ticket owner
        - Delete user ownership of the tickets
        - Call jackpot.safeTransferFrom(address(this),  _recipient, _ticketId[i])

# ScaledEntropyProvider Specification

## Overview

A utility contract that turns a single base randomness value into N independent, range-bounded random values by iteratively hashing the previous value and scaling to fit per-index inclusive ranges. Primary consumer is the `Jackpot` contract during drawing settlement.

- Deterministic per input: same inputs produce identical outputs on any chain.
- Stateless scaling: pure function for scaling a provided randomness into per-range outputs.
- Optional Pyth Entropy integration for sourcing high-quality on-chain randomness prior to scaling. See Pyth's Entropy contract for reference [`pyth-network/pyth-crosschain: Entropy.sol`](https://github.com/pyth-network/pyth-crosschain/blob/main/target_chains/ethereum/contracts/contracts/entropy/Entropy.sol).

## Interface

- IScaledEntropyProvider
  - _getScaledRandomness(bytes32 _baseRandomness, uint256[] memory _minRange, uint256[] memory _maxRange) internal pure returns (uint256[] memory scaledRandomNumbers)
    - Preconditions:
      - _minRange.length == _maxRange.length
      - _minRange.length > 0
      - For each i: _maxRange[i] >= _minRange[i]
    - Postconditions:
      - scaledRandomNumbers.length == _minRange.length
      - scaledRandomNumbers[i] in [ _minRange[i], _maxRange[i] ] (inclusive)
    - Algorithm:
      - seed = _baseRandomness
      - For i in 0..N-1:
        - seed = keccak256(abi.encode(seed, i))
        - width = _maxRange[i] - _minRange[i] + 1
        - scaledRandomNumbers[i] = _minRange[i] + (uint256(seed) % width)

  - requestAndCallbackScaledRandomness(bytes32 _userRandomNumber, uint256[] memory _minRange, uint256[] memory _maxRange, address _callback, bytes4 _selector, bytes memory _context) external payable returns (bytes32 requestId)
    - Description: Convenience method to source base randomness via Pyth Entropy, then compute scaled values and callback the consumer with the result.
    - Callback signature expected at `_callback` is: `_selector(bytes32 requestId, uint256[] memory scaledRandomNumbers, bytes memory context)`.

## Structs
- SetRequest
    - uint256 samples
    - uint256 min
    - uint256 max
    - bool withReplacement

## Events

- EntropyRequested(bytes32 indexed requestId, address indexed requester, uint256 feePaid)
- EntropyFulfilled(bytes32 indexed requestId, bytes32 baseRandomness)
- ScaledRandomnessDelivered(bytes32 indexed requestId, address indexed callback, uint256 count)

## Errors
- CallbackFailed(bytes4 selector)

## State

- address pythEntropy; // Pyth Entropy contract address
- mapping(uint64 => PendingRequest) pending; // Tracks outstanding Pyth requests

- struct PendingRequest {
  - address callback;
  - bytes4 selector;
  - bytes context;
  - SetRequest[] setRequests;
}

## Functions

- requestAndCallbackScaledRandomness(bytes32 _userRandomNumber, SetRequest[] memory _setRequests, address _callback, bytes4 _selector, bytes memory _context) external payable returns(bytes32 requestId)
    - Validate _callback != address(0)
    - Call Pyth Entropy contract to request randomness, passing _userRandomNumber and forwarding msg.value as fee
        - requestId = PythEntropy.requestRandomness{value: msg.value}(_userRandomNumber)  // See Pyth Entropy reference: https://github.com/pyth-network/pyth-crosschain/blob/main/target_chains/ethereum/contracts/contracts/entropy/Entropy.sol
    - pending[requestId] = PendingRequest{callback: _callback, selector: _selector, context: _context, setRequests: _setRequests}
    - emit EntropyRequested(requestId, msg.sender, msg.value)
    - return requestId

- entropyCallback(uint64 sequence, address provider, bytes32 randomNumber) external
    - Get req = pending[sequence]
    - Validate req.callback != address(0)
    - scaled = _getScaledRandomness(_baseRandomness, req.minRange, req.maxRange)
    - Perform low-level call to req.callback with req.selector(_requestId, scaled, req.context)
        - If call fails, revert CallbackFailed(req.selector)
    - emit EntropyFulfilled(_requestId, _baseRandomness)
    - emit ScaledRandomnessDelivered(_requestId, req.callback, scaled.length)
    - delete pending[_requestId]

- _getScaledRandomness(bytes32 _baseRandomness, uint256[] memory _minRange, uint256[] memory _maxRange) internal pure returns(uint256[] memory scaledRandomNumbers)
    - Validate _minRange.length == _maxRange.length
    - Validate _minRange.length > 0
    - For i in 0.._minRange.length-1
        - Validate _maxRange[i] >= _minRange[i]
    - Declare scaledRandomNumbers = new uint256[](_minRange.length)
    - Declare seed = _baseRandomness
    - For i in 0.._minRange.length-1
        - seed = keccak256(abi.encode(seed, i))
        - rangeWidth = _maxRange[i] - _minRange[i] + 1
        - scaledRandomNumbers[i] = _minRange[i] + (uint256(seed) % rangeWidth)
    - return scaledRandomNumbers

## Trie Lib modifications
function countTierMatchesWithBonusball(
    Trie storage trie,
    uint256 querySet
) internal view returns (uint256[] memory result) {
    // result[k] = how many sets have exactly m matches where k = m*2 + {0 if last tier doesn't match || 1 if last tier matches}
    result = new uint256[](trie.cardinality*2);
    _countTiersWithBonusball(trie.root, querySet, 0, 0, trie.cardinality, result);
}

function _countTiersWithBonusball(
    Node storage node,
    uint256 querySet,
    uint256 matched,
    uint8 bonusballMatch
    uint256 depth,
    uint256[] memory result,
    uint256[] memory dupResult
) private view {
    // terminal node: end of a stored set
    if (node.setCount > 0) {
        result[matched*2 + bonusballMatch] += node.setCount;
        dupResult[matched*2 + bonusballMatch] += node.setCount - 1;
        return;
    }

    uint256 children = node.childPresence;
    if (children == 0) return;

    do {
        uint256 i = Bits.ctz(children);

        // If we're about to enter the LAST layer, treat the match as boolean only
        if (depth == cardinality - 1) {
            // Add to the count in-place
            _countTiersSpecial(
                node.children[uint8(i)],
                querySet,
                matched,
                (querySet >> i) & 1,
                depth + 1,
                result
            );
        } else {
            // normal case – not yet at last layer, accumulate matched count
            uint256 isInQuerySet = (querySet >> i) & 1;
            _countTiersSpecial(
                node.children[uint8(i)],
                querySet,
                matched + isInQuerySet,
                0,
                depth + 1,
                result
            );
        }

        children &= ~(1 << i);
    } while (children != 0);
}

## Notes

- Request ID is the value returned by the Pyth Entropy contract; store and use it as the canonical key.
- Ranges are inclusive: [min, max].
- Seed chaining via keccak256(abi.encode(seed, i)) yields independent per-index values from a single base value.
- Gas: O(N) over number of requested outputs.
- Integration example: Jackpot.runJackpot calls requestAndCallbackScaledRandomness{value: fee}(_userRandomNumber, minRange, maxRange, jackpotAddress, Jackpot.scaledEntropyCallback.selector, context) and receives results in the callback.