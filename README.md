# Megapot audit details
- Total Prize Pool: $30,000 in USDC
    - HM awards: up to $25,920 in USDC 
        - If no valid Highs or Mediums are found, the HM pool is $0 
    - QA awards: $1,080 in USDC
    - Judge awards: $2,500 in USDC 
    - Scout awards: $500 USDC 
- [Read our guidelines for more details](https://docs.code4rena.com/competitions)
- Starts November 3, 2025 20:00 UTC 
- Ends November 13, 2025 20:00 UTC

### ❗ Important notes for wardens
1. A coded, runnable PoC is required for all High/Medium submissions to this audit. 
    - This repo includes a basic template to run the test suite.
    - PoCs must use the test suite provided in this repo.
    - Your submission will be marked as Insufficient if the POC is not runnable and working with the provided test suite.
    - Exception: PoC is optional (though recommended) for wardens with signal ≥ 0.68.
1. Judging phase risk adjustments (upgrades/downgrades):
    - High- or Medium-risk submissions downgraded by the judge to Low-risk (QA) will be ineligible for awards.
    - Upgrading a Low-risk finding from a QA report to a Medium- or High-risk finding is not supported.
    - As such, wardens are encouraged to select the appropriate risk level carefully during the submission phase.

## V12 findings

[V12](https://v12.zellic.io/) is [Zellic](https://zellic.io)'s in-house AI auditing tool. It is the only autonomous Solidity auditor that [reliably finds Highs and Criticals](https://www.zellic.io/blog/introducing-v12/). All issues found by V12 will be judged as out of scope and ineligible for awards.

V12 findings will be posted in this section within the first two days of the competition.  

## Publicly known issues

_Anything included in this section is considered a publicly known issue and is therefore ineligible for awards._

- Rounding/truncation: accumulator and payout math truncates in favor of solvency; small “dust” is expected.
- Emergency refunds don’t claw back past referral fees: policy decision; refunded users with referrals receive ticketPrice minus referral portion
- Emergency mode is not intended to be recoverable - it is meant to be enabled in the case where the Jackpot gets stuck and can no longer progress
- If no referral scheme is passed for a ticket then referral fees accrue to the LP pool

✅ SCOUTS: Please format the response above 👆 so its not a wall of text and its readable.

# Overview

[ ⭐️ SPONSORS: add info here ]

## Links

- **Previous audits:**  Zellic report pending
  - ✅ SCOUTS: If there are multiple report links, please format them in a list.
- **Documentation:** https://github.com/coordinationlabs/megapot-v2-contracts
- **Website:** https://megapot.io/
- **X/Twitter:** https://x.com/megapot

---

# Scope

[ ✅ SCOUTS: add scoping and technical details here ]

### Files in scope
- ✅ This should be completed using the `metrics.md` file
- ✅ Last row of the table should be Total: SLOC
- ✅ SCOUTS: Have the sponsor review and and confirm in text the details in the section titled "Scoping Q amp; A"

*For sponsors that don't use the scoping tool: list all files in scope in the table below (along with hyperlinks) -- and feel free to add notes to emphasize areas of focus.*

| Contract | SLOC | Purpose | Libraries used |  
| ----------- | ----------- | ----------- | ----------- |
| [contracts/folder/sample.sol](https://github.com/code-423n4/repo-name/blob/contracts/folder/sample.sol) | 123 | This contract does XYZ | [`@openzeppelin/*`](https://openzeppelin.com/contracts/) |

### Files out of scope
✅ SCOUTS: List files/directories out of scope

# Additional context

## Areas of concern (where to focus for bugs)
1) Is there any way to drain funds in the jackpot via LP or referrer deposit/withdraw flows?
2) Is there any way to drain the jackpot by falsifying tickets or gaming randomness?
3) Making sure the jackpot is truly fair and cannot be exploited (ie randomness is being correctly used and creating truly random outputs)
4) Is there any way that the jackpot could end up being -EV for LPs? Can we guarantee a minimum amount of edge?
5) Is there any way the jackpot could end up under-collateralized via accounting errors? Either business logic (ie. not accounting for all ticket winners, miscounting winners, misidentifying winners on claim) or rounding errors (especially accrued over time, rounding should be conservative with respect to collateralization)
6) Is there any way that LPs, referrers, or users could not be paid out what they're owed due to faulty state tracking or math? (ie not all ticket winners accounted for)
7) Is there any way to lock funds in the jackpot for any user - winners, referrers, LPs?
8) Is there any way that the jackpot could potentially get stuck and be unable to progress to the next drawing?
9) Can EIP-712 signatures be exploited as part of the bridging manager to either "steal" someones tickets or otherwise interfere with accounting? Either from signature replays or attempting hash collision.
10) is the case where the guaranteed payouts + premium tier minimum exceed the total value of the prize pool adequately handled?
11) Is all the bitpacking logic sound? Are there any potential boundary errors that could arise either between the lower bits where the normals are or the higher bits where powerball must be less than 255 - normalBall Max?
12) Can admin changes (e.g., ticketPrice, normalBallMax, fees) made mid-drawing create inconsistent states or violate expectations for players/LPs? Can global state changes affect the outcome of prior drawings (ie using a global param in calculations concerning a prior drawing)?

✅ SCOUTS: Please format the response above 👆 so its not a wall of text and its readable.

## Main invariants

Payouts & Solvency

  - Total user payouts per drawing ≤ prizePool (never over-
  allocates).
  - Minimum payouts gating: if (minimumPayoutAllocation +
  premiumFloor) > prizePool, guaranteed minimums are skipped;
  otherwise minimums are paid and the remainder is allocated by
  weights.
  - Premium tier weights sum to 1e18; all payouts denominated in USDC (6
  decimals) with truncation favoring solvency.
  - Duplicate winners are proportionally reduce the premium payouts within a tier
  - Sum of all LP deposits (active and inactive), claimed winnings, and current drawing ticket    purchases must be less than total USDC balance of the contract (we expect some rounding that leaves dust unaccounted for)

  Tickets & Tiering

  - Normals are length 5, unique, in [1..normalBallMax]; bonusball
  in [1..bonusMax].
  - Bitpacking: normals occupy bits [1..normalBallMax]; bonusball at
  (normalBallMax + bonusball).
  - Tier formula: tierId = 2*(matchedNormals) + (bonusballMatch ?
  1 : 0), range [0..11].
  - Tickets are single-claim: burn before payout; no double-claim
  possible.

  LP & Accumulator

  - Accumulator strictly > 0 for all settled drawings.
  - Share/USDC conversions use the correct historical accumulator
  for the drawing of deposit/withdrawal.
  - Pool cap respect: deposits cannot exceed (lpPoolTotal +
  pendingDeposits); cannot set cap below current total + pending
  deposits.
  - Pending deposits are valued in USDC (this round); pending
  withdrawals are shares (finalized at settlement).

  Referrals & Fees

  - Referral splits sum exactly to PRECISE_UNIT; zero addresses and
  zero splits rejected.
  - Referrer share on winnings is deducted from user payout; if no
  scheme, referrer share is added to LP earnings.
  - Protocol fee applies only when (lpEarnings − userWinnings) >
  threshold; fee = (excess − threshold) * rate.

  Entropy & Draw Lifecycle

  - runJackpot only after drawingTime and when unlocked; locks
  drawing before request.
  - Entropy callback only from the configured provider and only when
  locked; completes settlement and initializes next drawing.
  - Entropy fee uses base + variable gas per powerball;
  getEntropyCallbackFee matches fee input to runJackpot.

  Access Control & Safety

  - Critical paths are nonReentrant; token transfers use SafeERC20.
  - Emergency mode gates refunds and emergency LP withdrawals;
  normal operations disabled while active.
  - Admin parameter changes apply to future drawings (not mid-
  drawing retroactive changes).

✅ SCOUTS: Please format the response above 👆 so its not a wall of text and its readable.

## All trusted roles in the protocol

Owner - can update various jackpot settings

✅ SCOUTS: Please format the response above 👆 using the template below👇

| Role                                | Description                       |
| --------------------------------------- | ---------------------------- |
| Owner                          | Has superpowers                |
| Administrator                             | Can change fees                       |

✅ SCOUTS: Please format the response above 👆 so its not a wall of text and its readable.

## Running tests

# Prerequisites

- Node.js 20+
- Yarn package manager
- Git

git clone <repo_url>
cd megapot-v2-contracts
yarn install
cp .env.example .env
yarn test:clean

✅ SCOUTS: Please format the response above 👆 using the template below👇

```bash
git clone https://github.com/code-423n4/2023-08-arbitrum
git submodule update --init --recursive
cd governance
foundryup
make install
make build
make sc-election-test
```
To run code coverage
```bash
make coverage
```

✅ SCOUTS: Add a screenshot of your terminal showing the test coverage

## Miscellaneous
Employees of Megapot and Coordination Labs and employees' family members are ineligible to participate in this audit.

Code4rena's rules cannot be overridden by the contents of this README. In case of doubt, please check with C4 staff.


# Scope

*See [scope.txt](https://github.com/code-423n4/2025-11-megapot/blob/main/scope.txt)*

### Files in scope


| File   | Logic Contracts | Interfaces | nSLOC | Purpose | Libraries used |
| ------ | --------------- | ---------- | ----- | -----   | ------------ |
| /contracts/lib/Combinations.sol | 1| **** | 46 | |solady/src/utils/LibBit.sol|
| /contracts/lib/FisherYatesWithRejection.sol | 1| **** | 31 | ||
| /contracts/lib/JackpotErrors.sol | 1| **** | 56 | ||
| /contracts/lib/TicketComboTracker.sol | 1| **** | 122 | |solady/src/utils/LibBit.sol|
| /contracts/lib/UintCasts.sol | 1| **** | 17 | ||
| /contracts/GuaranteedMinimumPayoutCalculator.sol | 1| **** | 138 | |@openzeppelin/contracts/access/Ownable.sol|
| /contracts/Jackpot.sol | 1| **** | 715 | |@openzeppelin/contracts/token/ERC20/IERC20.sol<br>@openzeppelin/contracts/token/ERC721/IERC721.sol<br>solady/src/utils/LibBit.sol<br>@openzeppelin/contracts/utils/math/Math.sol<br>@openzeppelin/contracts/access/Ownable.sol<br>@openzeppelin/contracts/access/Ownable2Step.sol<br>@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol<br>@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol|
| /contracts/JackpotBridgeManager.sol | 1| **** | 138 | |@openzeppelin/contracts/utils/cryptography/ECDSA.sol<br>@openzeppelin/contracts/utils/cryptography/EIP712.sol<br>@openzeppelin/contracts/token/ERC721/IERC721.sol<br>@openzeppelin/contracts/token/ERC20/IERC20.sol<br>@openzeppelin/contracts/access/Ownable.sol<br>@openzeppelin/contracts/access/Ownable2Step.sol<br>@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol<br>@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol|
| /contracts/JackpotLPManager.sol | 1| **** | 188 | |@openzeppelin/contracts/token/ERC20/IERC20.sol<br>@openzeppelin/contracts/access/Ownable.sol|
| /contracts/JackpotTicketNFT.sol | 1| **** | 92 | |solady/src/tokens/ERC721.sol|
| /contracts/ScaledEntropyProvider.sol | 1| **** | 125 | |@openzeppelin/contracts/access/Ownable.sol<br>@pythnetwork/entropy-sdk-solidity/IEntropyConsumer.sol<br>@pythnetwork/entropy-sdk-solidity/IEntropyV2.sol|
| /contracts/interfaces/IJackpot.sol | ****| 1 | 7 | ||
| /contracts/interfaces/IJackpotLPManager.sol | ****| 1 | 8 | ||
| /contracts/interfaces/IJackpotTicketNFT.sol | ****| 1 | 14 | ||
| /contracts/interfaces/IPayoutCalculator.sol | ****| 1 | 3 | ||
| /contracts/interfaces/IScaledEntropyProvider.sol | ****| 1 | 9 | ||
| **Totals** | **11** | **5** | **1709** | | |

### Files out of scope

*See [out_of_scope.txt](https://github.com/code-423n4/2025-11-megapot/blob/main/out_of_scope.txt)*

| File         |
| ------------ |
| ./contracts/mocks/ETHRejectingContract.sol |
| ./contracts/mocks/EntropyCallbackMock.sol |
| ./contracts/mocks/EntropyMock.sol |
| ./contracts/mocks/FisherYatesWithRejectionTester.sol |
| ./contracts/mocks/MockDepository.sol |
| ./contracts/mocks/MockJackpot.sol |
| ./contracts/mocks/ReentrantUSDCMock.sol |
| ./contracts/mocks/ScaledEntropyProviderMock.sol |
| ./contracts/mocks/TicketComboTrackerTester.sol |
| ./contracts/mocks/USDCMock.sol |
| ./contracts/mocks/UintCastsTester.sol |
| Totals: 11 |

