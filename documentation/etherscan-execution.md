# Etherscan Execution Guide for Jackpot Contract

This guide provides step-by-step instructions for executing transactions on the Jackpot jackpot contract via Etherscan.

## Contract Information

- **Network**: Base Sepolia Testnet (Chain ID: 84532)
- **Contract Address**: `0xDF61A9c7d6B35AA2C9eB4F919d46068E24bFAa3C`
- **Etherscan URL**: https://sepolia.basescan.org/address/0xDF61A9c7d6B35AA2C9eB4F919d46068E24bFAa3C
- **USDC Contract**: `0xD1Af44EfaD81A74E1D113b354701D4D81A3847ad`

## Prerequisites

1. **Wallet Setup**: MetaMask or similar wallet connected to Base Sepolia testnet
2. **Base Sepolia ETH**: For transaction gas fees
3. **Test USDC**: For purchasing tickets (contract: `0xD1Af44EfaD81A74E1D113b354701D4D81A3847ad`)
4. **USDC Approval**: You must approve the Jackpot contract to spend your USDC before buying tickets

## Function Execution Instructions

### 1. buyTickets Function

Allows users to purchase jackpot tickets for the current drawing.

#### Parameters:
- `_tickets`: Array of ticket structures
- `_recipient`: Address that will receive the ticket NFTs
- `_referrers`: Array of referrer addresses (can be empty: `[]`)
- `_referralSplitBps`: Array of referral fee splits (can be empty: `[]`)
- `_source`: Bytes32 source identifier for tracking (use `0x0000000000000000000000000000000000000000000000000000000000000000`)

#### Ticket Structure:
```
Ticket {
  normals: [uint8, uint8, uint8, uint8, uint8],  // 5 normal numbers
  bonusball: uint8                                // 1 bonusball number
}
```

#### Step-by-Step Execution:

1. **Go to Contract Page**: Navigate to https://sepolia.basescan.org/address/0xDF61A9c7d6B35AA2C9eB4F919d46068E24bFAa3C

2. **Connect Wallet**: Click "Connect to Web3" and connect your wallet

3. **Navigate to Write Contract**: Click the "Contract" tab, then "Write Contract"

4. **Approve USDC First** (if not done already):
   - Go to USDC contract: https://sepolia.basescan.org/address/0xD1Af44EfaD81A74E1D113b354701D4D81A3847ad
   - Call `approve` function with:
     - `spender`: `0xDF61A9c7d6B35AA2C9eB4F919d46068E24bFAa3C`
     - `amount`: Large number like `1000000000` (1000 USDC with 6 decimals)

5. **Call buyTickets**:
   - Find the `buyTickets` function
   - Fill parameters:

#### Example Input Format:

```
_tickets: [[[1,2,3,4,5],7]]
_recipient: 0xYourWalletAddress
_referrers: []
_referralSplitBps: []
_source: 0x0000000000000000000000000000000000000000000000000000000000000000
```

#### Multiple Tickets Example:
```
_tickets: [[[1,2,3,4,5],4], [[6,7,8,9,10],7]]
_recipient: 0xYourWalletAddress
_referrers: []
_referralSplitBps: []
_source: 0x0000000000000000000000000000000000000000000000000000000000000000
```

#### With Referrals Example:
- Note that for referrals the sum of the array must be 1e18 (the natspec is wrong about it being Bps)
```
_tickets: [{"normals":[1,2,3,4,5],"bonusball":6}]
_recipient: 0xYourWalletAddress
_referrers: ["0xReferrerAddress1", "0xReferrerAddress2"]
_referralSplitBps: ["500000000000000000", "500000000000000000"]
_source: 0x0000000000000000000000000000000000000000000000000000000000000000
```

### 2. runJackpot Function

Executes the jackpot drawing (typically called by contract owner or authorized users).

#### Parameters:
- `_userRandomNumber`: Bytes32 random seed for additional entropy

#### Step-by-Step Execution:

1. **Check Drawing Time**: Ensure the current drawing time has passed

2. **Get Required ETH for Entropy Fees**:
   - Navigate to the ScaledEntropyProvider contract: https://sepolia.basescan.org/address/0x79abA78e34F6B2ce138dBF88ef20C1571f47B1fC
   - Go to "Contract" → "Read Contract"
   - Call the `getFee` function with parameter:
     - `gasLimit`: Use `400000` (this is the entropyBaseGasLimit from the Jackpot contract)
   - The returned value is the amount of ETH (in wei) you need to include with your `runJackpot` transaction
   - Example: If `getFee(500000)` returns `1000000000000000`, you need 0.001 ETH (you can click on the amount on Etherscan and it will go to another page that shows the ETH value)

3. **Navigate to Write Contract** on the Jackpot contract page

4. **Call runJackpot**:

#### Example Input:
```
_userRandomNumber: 0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef
```
- Note that for testing purposes it's not super critical that this number is random
**Important**: 
- Include the exact ETH amount returned by `getFee(400000)` scaled to ETH in the transaction value field
- Only works if drawing time has passed and drawing is not locked
- Typically requires owner privileges

### 3. claimWinnings Function

Allows ticket holders to claim winnings from completed drawings.

#### Parameters:
- `_userTicketIds`: Array of ticket IDs (NFT token IDs) to claim

#### Step-by-Step Execution:

1. **Find Your Ticket IDs**:
   - Check your wallet for Jackpot NFTs
   - Or view transaction history from ticket purchases
   - Ticket IDs are returned from `buyTickets` transactions

2. **Navigate to Write Contract** on the contract page

3. **Call claimWinnings**:

#### Example Input:
```
_userTicketIds: ["123456789", "987654321"]
```

#### Single Ticket Example:
```
_userTicketIds: ["123456789"]
```

## Common Issues and Troubleshooting

### Transaction Failures

1. **"JackpotLocked" Error**: Drawing is currently locked, wait for next drawing period
2. **"TicketPurchasesDisabled" Error**: Ticket purchases are temporarily disabled
3. **"InsufficientAllowance" Error**: Increase USDC approval amount
4. **"InvalidTicketCount" Error**: Provide at least one ticket
5. **"InvalidBonusball" Error**: Bonusball number exceeds maximum allowed

### Number Ranges

- Normal numbers: Check current drawing state for valid range (typically 1-30)
- Bonusball: Check current drawing state for valid range (typically 1-9)
- All numbers must be unique within the normals array
- Numbers must be within valid ranges for current drawing

## Reading Contract State

### Useful View Functions:

1. **currentDrawingId()**: Get current drawing ID
2. **getDrawingState(drawingId)**: Get drawing information
3. **ticketPrice()**: Get current ticket price
4. **referralFees(address)**: Check referral fees to claim

### Example State Queries:

```
// Get current drawing ID
currentDrawingId() -> returns uint256

// Get current ticket price (in USDC wei - 6 decimals)
ticketPrice() -> returns uint256

// Get drawing state
getDrawingState(currentDrawingId) -> returns DrawingState struct
```

## Getting User Ticket Information

The JackpotTicketNFT contract stores all ticket information as ERC-721 NFTs. Users can query their ticket details using the following methods:

### JackpotTicketNFT Contract Information
- **Contract Address**: `0x20BbdC267E3Bd7DfD852569AcE4053595c80DEfb`
- **Etherscan URL**: https://sepolia.basescan.org/address/0x20BbdC267E3Bd7DfD852569AcE4053595c80DEfb

### Viewing Your Tickets

#### Method 1: Check Individual Ticket Information

1. **Navigate to JackpotTicketNFT Contract**: https://sepolia.basescan.org/address/0x20BbdC267E3Bd7DfD852569AcE4053595c80DEfb
2. **Go to "Contract" → "Read Contract"**
3. **Use `getTicketInfo` function**:

```
getTicketInfo(ticketId) -> returns TrackedTicket struct
```

**Parameters**:
- `ticketId`: The NFT token ID from your ticket purchase transaction

**Returns**:
- `drawingId`: Which drawing this ticket is for
- `ticket`: Packed ticket numbers (needs decoding)
- `referralScheme`: Referral scheme hash used

#### Method 2: Get All Tickets for a Drawing

Use the `getUserTickets` function to get all tickets for a specific user and drawing:

```
getUserTickets(user, drawingId) -> returns TrackedTicket[] array
```

**Parameters**:
- `user`: Your wallet address
- `drawingId`: The drawing ID to check

#### Method 3: Check Your NFT Balance

Use standard ERC-721 functions:

```
// Check how many tickets you own
balanceOf(yourAddress) -> returns uint256

// Check if you own a specific ticket
ownerOf(ticketId) -> returns address
```

### Understanding Packed Ticket Numbers

The `ticket` field in TrackedTicket contains packed number information. To decode the actual numbers:

- The ticket is stored as a bit vector where each bit represents a number
- Normal numbers (1-N) are stored in the lower bits
- Bonusball number is stored in the higher bits

#### Using the Ticket Unpacker Script

We've provided a handy script to decode packed tickets. In your terminal, run:

```bash
node unpack-ticket.js <packedTicket> <maxNormalBall>
```

**Example:**
```bash
node unpack-ticket.js 123456789 30
```

**To get the maxNormalBall value:**
1. Call `getDrawingState(drawingId)` on the main contract
2. Use the `ballMax` field from the result

**Script Output:**
```
🎫 Unpacking Ticket Numbers
==========================
Packed Ticket: 123456789
Max Normal Ball: 30

📊 Unpacked Results:
Normal Numbers: [1, 5, 15, 25, 30]
Bonusball: 8

✅ Unpacking complete!
```

### Finding Your Ticket IDs

#### From Transaction History:
1. **Check your `buyTickets` transaction** on Etherscan
2. **Look at the "Logs" section** of the transaction
3. **Find "TicketPurchased" events** - the `userTicketId` field contains your ticket ID

### Example Queries

```
// Get info for ticket ID 123456789
getTicketInfo(123456789)

// Get all tickets for your address in drawing 5
getUserTickets("0xYourWalletAddress", 5)

// Check how many tickets you own total
balanceOf("0xYourWalletAddress")
```