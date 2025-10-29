# Test Standards Guide

This guide outlines the specific formatting and setup patterns required for tests in this codebase. Follow these standards to ensure consistency and maintainability.

## Import Structure

### Required Imports Pattern
```typescript
import { ethers } from "hardhat";
import DeployHelper from "@utils/deploys";

import {
  getWaffleExpect,
  getAccounts
} from "@utils/test/index";
import { Account } from "@utils/test";
import { TrackedTicket } from "@utils/types"; // Import relevant types

import { JackpotTicketNFT, MockJackpot } from "@utils/contracts";
import { takeSnapshot, SnapshotRestorer } from "@nomicfoundation/hardhat-toolbox/network-helpers";

const expect = getWaffleExpect();
```

**Key Points:**
- Use `DeployHelper` from `@utils/deploys` - never use ethers.getContractFactory directly
- Use `getWaffleExpected` and `getAccounts` from `@utils/test/index`
- Use `Account` type from `@utils/test` instead of `SignerWithAddress`
- Import contract types from `@utils/contracts`
- Import relevant types from `@utils/types` for better readability
- Always use `takeSnapshot` and `SnapshotRestorer` for test isolation

## Test Setup Pattern

### Required Setup Structure
```typescript
describe("ContractName", () => {
  let owner: Account;
  let user1: Account;
  let user2: Account;
  
  let contractInstance: ContractType;
  let mockContract: MockType;
  let snapshot: SnapshotRestorer;

  beforeEach(async () => {
    [owner, user1, user2] = await getAccounts();
    
    const deployer = new DeployHelper(owner.wallet);
    mockContract = await deployer.deployMockContract();
    contractInstance = await deployer.deployContract(await mockContract.getAddress());
    
    snapshot = await takeSnapshot();
  });

  beforeEach(async () => {
    await snapshot.restore();
  });
  
  // ... tests
});
```

**Key Points:**
- Use `Account` type, not `SignerWithAddress`
- Use `DeployHelper` with `owner.wallet` pattern
- Always have two `beforeEach` blocks - one for setup, one for snapshot restore
- Use descriptive variable names

## Test Structure Pattern

### Function Testing Structure
```typescript
describe("#functionName", () => {
  let subjectParam1: bigint;
  let subjectParam2: string;
  let subjectCaller: Account;

  beforeEach(async () => {
    subjectParam1 = 1n;
    subjectParam2 = "example";
    subjectCaller = owner;
  });

  async function subject(): Promise<ReturnType> {
    return await contractInstance.connect(subjectCaller.wallet).functionName(
      subjectParam1,
      subjectParam2
    );
  }

  describe("when normal conditions", () => {
    it("should perform expected behavior", async () => {
      const result: ReturnType = await subject();
      expect(result.property).to.equal(expectedValue);
    });
  });

  describe("when error conditions", () => {
    beforeEach(async () => {
      subjectCaller = unauthorized;
    });

    it("should revert with expected error", async () => {
      await expect(subject()).to.be.revertedWithCustomError(contract, "ErrorName");
    });
  });
});
```

**Key Points:**
- Use `#functionName` prefix in describe blocks for easy searchability
- Use `subjectParameterName` variables for all test parameters
- Create a clean `subject()` function that just calls the function under test
- Use nested describe blocks with "when" conditions for different scenarios
- Use explicit TypeScript types for return values
- Use `.wallet` when connecting accounts to contracts

## Data Types and Constants

### BigInt Usage
```typescript
// Constants - always use BigInt suffix for contract values
const DRAWING_ID_1 = 1n;
const TICKET_ID_1 = 1001n;
const PACKED_TICKET_1 = 0x123456n;

// Variable types - use bigint, not number
let subjectTicketId: bigint;
let subjectDrawingId: bigint;
```

**Key Points:**
- Use BigInt (`1n`, `2n`) for all contract-related numeric values
- Use `bigint` type annotations, not `number`
- This prevents comparison issues between contract returns and test values

## Type Annotations

### Explicit Return Types
```typescript
// Good - explicit typing
const ticketInfo: TrackedTicket = await contract.getTicketInfo(ticketId);
const tickets: TrackedTicket[] = await contract.getUserTickets(user, drawingId);

// Bad - no typing
const ticketInfo = await contract.getTicketInfo(ticketId);
const tickets = await contract.getUserTickets(user, drawingId);
```

**Key Points:**
- Always use explicit type annotations for contract function returns
- Import and use proper types from `@utils/types`
- This makes code much more readable and helps catch type errors

## Mock Contract Pattern

### Testing Authorization
```typescript
// Create mock contract that can call protected functions
const MockContract = await ethers.getContractFactory("MockContractName");
mockContract = await MockContract.deploy();

// Add to DeployHelper
public async deployMockContract(): Promise<MockContract> {
  return await new MockContract__factory(this._deployerSigner).deploy();
}

// In tests - test both authorized and unauthorized calls
async function subject(): Promise<any> {
  if (subjectCaller === owner) {
    return await mockContract.protectedFunction(contractAddress, ...params);
  } else {
    return await contract.connect(subjectCaller.wallet).protectedFunction(...params);
  }
}
```

**Key Points:**
- Create mock contracts for testing authorization patterns
- Add mock contracts to DeployHelper and utils/contracts.ts
- Test both authorized (through mock) and unauthorized (direct) calls

## Utils File Updates

### Required File Updates
When adding new contracts/mocks:

1. **`utils/contracts.ts`** - Add contract export
2. **`utils/deploys.ts`** - Add deploy method and imports
3. **`utils/types.ts`** - Add any new type definitions (if needed)

## Test Description Conventions

### Language Patterns
```typescript
describe("#functionName", () => {          // Use # prefix
  describe("when condition exists", () => { // Use "when" for conditions
    it("should do expected thing", () => {  // Use "should" language
```

### Indentation and Formatting
- Use 2-space indentation consistently
- Use arrow functions for describe/it blocks
- Keep test descriptions concise but descriptive

## Common Mistakes to Avoid

1. **Don't use `ethers.getContractFactory`** - Use `DeployHelper` instead
2. **Don't use `SignerWithAddress`** - Use `Account` type
3. **Don't use regular numbers** - Use BigInt for contract values
4. **Don't skip type annotations** - Always type contract returns
5. **Don't forget snapshot restoration** - Always use the two beforeEach pattern
6. **Don't forget to update utils files** - Add new contracts to proper files

Following these standards ensures tests are consistent, maintainable, and follow the established patterns in the codebase.