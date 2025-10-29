# Megapot audit details
- Total Prize Pool: XXX XXX USDC (Airtable: Total award pool)
    - HM awards: up to XXX XXX USDC (Airtable: HM (main) pool)
        - If no valid Highs or Mediums are found, the HM pool is $0 (🐺 C4 EM: adjust in case of tiered pools)
    - QA awards: XXX XXX USDC (Airtable: QA pool)
    - Judge awards: XXX XXX USDC (Airtable: Judge Fee)
    - Scout awards: $500 USDC (Airtable: Scout fee - but usually $500 USDC)
    - (this line can be removed if there is no mitigation) Mitigation Review: XXX XXX USDC
- [Read our guidelines for more details](https://docs.code4rena.com/competitions)
- Starts XXX XXX XX 20:00 UTC (ex. `Starts March 22, 2023 20:00 UTC`)
- Ends XXX XXX XX 20:00 UTC (ex. `Ends March 30, 2023 20:00 UTC`)

### ❗ Important notes for wardens
(🐺 C4 staff: delete the PoC requirement section if not applicable - i.e. for non-Solidity/EVM audits.)
1. A coded, runnable PoC is required for all High/Medium submissions to this audit. 
    - This repo includes a basic template to run the test suite.
    - PoCs must use the test suite provided in this repo.
    - Your submission will be marked as Insufficient if the POC is not runnable and working with the provided test suite.
    - Exception: PoC is optional (though recommended) for wardens with signal ≥ 0.68.
1. Judging phase risk adjustments (upgrades/downgrades):
    - High- or Medium-risk submissions downgraded by the judge to Low-risk (QA) will be ineligible for awards.
    - Upgrading a Low-risk finding from a QA report to a Medium- or High-risk finding is not supported.
    - As such, wardens are encouraged to select the appropriate risk level carefully during the submission phase.

## V12 findings (🐺 C4 staff: remove this section for non-Solidity/EVM audits)

[V12](https://v12.zellic.io/) is [Zellic](https://zellic.io)'s in-house AI auditing tool. It is the only autonomous Solidity auditor that [reliably finds Highs and Criticals](https://www.zellic.io/blog/introducing-v12/). All issues found by V12 will be judged as out of scope and ineligible for awards.

V12 findings will be posted in this section within the first two days of the competition.  

## Publicly known issues

_Anything included in this section is considered a publicly known issue and is therefore ineligible for awards._

## 🐺 C4: Begin Gist paste here (and delete this line)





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

