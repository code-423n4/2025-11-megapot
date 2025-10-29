import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const JackpotSystemModule = buildModule("JackpotSystem", (m) => {
  // Get all parameters from the environment configuration

  // External contract addresses
  const entropyAddress = m.getParameter("entropyAddress");
  const entropyProviderAddress = m.getParameter("entropyProviderAddress");
  
  // Core deployment parameters
  const drawingDurationInSeconds = m.getParameter("drawingDurationInSeconds");
  const normalBallMax = m.getParameter("normalBallMax");
  const bonusballMin = m.getParameter("bonusballMin");
  const lpEdgeTarget = m.getParameter("lpEdgeTarget");
  const reserveRatio = m.getParameter("reserveRatio");
  const referralFee = m.getParameter("referralFee");
  const referralWinShare = m.getParameter("referralWinShare");
  const protocolFee = m.getParameter("protocolFee");
  const protocolFeeThreshold = m.getParameter("protocolFeeThreshold");
  const ticketPrice = m.getParameter("ticketPrice");
  const maxReferrers = m.getParameter("maxReferrers");
  const entropyBaseGasLimit = m.getParameter("entropyBaseGasLimit");
  const minimumPayout = m.getParameter("minimumPayout");
  const premiumTierMinAllocation = m.getParameter("premiumTierMinAllocation");
  const premiumTierWeights = m.getParameter("premiumTierWeights");
  const minPayoutTiers = m.getParameter("minPayoutTiers");
  const bridgeName = m.getParameter("bridgeName");
  const bridgeVersion = m.getParameter("bridgeVersion");
  
  // Post-deployment parameters
  const multiSigAddress = m.getParameter("multiSigAddress");
  
  // Mock parameters (for testnet)
  const usdcInitialSupply = m.getParameter("usdcInitialSupply", "");
  const usdcName = m.getParameter("usdcName", "");
  const usdcSymbol = m.getParameter("usdcSymbol", "");

  // Always deploy USDC Mock and conditionally use it or existing contract
  const usdcMock = m.contract("USDCMock", [usdcInitialSupply, usdcName, usdcSymbol], {
    id: "USDCMock"
  });
  
  // For now, always use the mock. TODO: Add production logic for referencing existing USDC
  const usdc = usdcMock;

  // Deploy core Jackpot contract
  const jackpot = m.contract("Jackpot", [
    drawingDurationInSeconds,
    normalBallMax,
    bonusballMin,
    lpEdgeTarget,
    reserveRatio,
    referralFee,
    referralWinShare,
    protocolFee,
    protocolFeeThreshold,
    ticketPrice,
    maxReferrers,
    entropyBaseGasLimit
  ], {
    id: "Jackpot"
  });

  // Deploy supporting contracts that depend on Jackpot
  const jackpotNFT = m.contract("JackpotTicketNFT", [jackpot], {
    id: "JackpotTicketNFT"
  });
  
  const jackpotLPManager = m.contract("JackpotLPManager", [jackpot], {
    id: "JackpotLPManager"
  });

  const payoutCalculator = m.contract("GuaranteedMinimumPayoutCalculator", [
    jackpot,
    minimumPayout,
    premiumTierMinAllocation,
    minPayoutTiers,
    premiumTierWeights
  ], {
    id: "GuaranteedMinimumPayoutCalculator"
  });

  // Deploy Bridge Manager
  const bridgeManager = m.contract("JackpotBridgeManager", [
    jackpot,
    jackpotNFT,
    usdc,
    bridgeName,
    bridgeVersion
  ], {
    id: "JackpotBridgeManager"
  });

  // Deploy FisherYatesRejection library first (required by ScaledEntropyProvider)
  const fisherYatesLibrary = m.library("FisherYatesRejection", {
    id: "FisherYatesRejection"
  });

  // Deploy ScaledEntropyProvider with library
  const entropyProvider = m.contract("ScaledEntropyProvider", [
    entropyAddress,
    entropyProviderAddress
  ], {
    id: "ScaledEntropyProvider",
    libraries: {
      "contracts/lib/FisherYatesWithRejection.sol:FisherYatesRejection": fisherYatesLibrary
    }
  });

  // Initialize the Jackpot contract with all deployed addresses
  const jackpotInitialize = m.call(jackpot, "initialize", [
    usdc,
    jackpotLPManager,
    jackpotNFT,
    entropyProvider,
    payoutCalculator
  ], {
    id: "InitializeJackpot"
  });

  // Set protocol fee recipient to multisig
  const setProtocolFeeRecipient = m.call(jackpot, "setProtocolFeeAddress", [multiSigAddress], {
    id: "SetProtocolFeeRecipient",
    after: [jackpotInitialize]
  });

  // Transfer ownership of all contracts to multisig
  const transferJackpotOwnership = m.call(jackpot, "transferOwnership", [multiSigAddress], {
    id: "TransferJackpotOwnership",
    after: [jackpotInitialize]
  });

  const transferPayoutCalculatorOwnership = m.call(payoutCalculator, "transferOwnership", [multiSigAddress], {
    id: "TransferPayoutCalculatorOwnership"
  });

  const transferBridgeManagerOwnership = m.call(bridgeManager, "transferOwnership", [multiSigAddress], {
    id: "TransferBridgeManagerOwnership"  
  });

  const transferEntropyProviderOwnership = m.call(entropyProvider, "transferOwnership", [multiSigAddress], {
    id: "TransferEntropyProviderOwnership"
  });

  // Return all deployed contracts for reference
  return {
    usdc,
    jackpot,
    jackpotNFT,
    jackpotLPManager,
    payoutCalculator,
    bridgeManager,
    entropyProvider,
  };
});

export default JackpotSystemModule;
