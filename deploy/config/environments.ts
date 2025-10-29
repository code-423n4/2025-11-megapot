import { ether, usdc } from "@utils/common";
import { ONE_DAY_IN_SECONDS } from "@utils/constants";

// This file can be used to generate the JSON parameter files for the deployment

export interface DeploymentEnvironment {
  // Network Configuration
  network: {
    name: string;
    chainId: number;
    rpcUrl?: string;
  };
  
  // External Contract Addresses
  externalContracts: {
    usdc?: string; // undefined for testnet (will deploy mock), real address for production
    entropy: string; // Pyth entropy contract address
    entropyProvider: string; // Entropy provider address
  };
  
  // Deployment Parameters - mirrors your jackpotFixture structure
  deploymentParams: {
    // Core jackpot parameters
    drawingDurationInSeconds: bigint;
    normalBallMax: bigint;
    bonusballMin: bigint;
    lpEdgeTarget: bigint;
    reserveRatio: bigint;
    
    // Fee structure
    referralFee: bigint;
    referralWinShare: bigint;
    protocolFee: bigint;
    protocolFeeThreshold: bigint;
    
    // Game parameters
    ticketPrice: bigint;
    maxReferrers: bigint;
    
    // Entropy configuration
    entropyFee: bigint;
    
    // Payout calculator parameters
    minimumPayout: bigint;
    premiumTierWeights: bigint[];
    minPayoutTiers: boolean[];
    
    // Bridge manager parameters
    bridgeName: string;
    bridgeVersion: string;
  };
  
  // Post-deployment configuration
  postDeployment: {
    multiSigAddress: string; // Address to transfer ownership to
    initialDrawingTime?: bigint; // Optional initial drawing time
    initialLPValue?: bigint; // Optional initial LP value for testing
  };
  
  // Mock configuration (testnet only)
  mocks?: {
    usdcInitialSupply: bigint;
    usdcName: string;
    usdcSymbol: string;
  };
}

export const environments: Record<string, DeploymentEnvironment> = {
  localhost: {
    network: {
      name: "hardhat",
      chainId: 31337,
    },
    externalContracts: {
      // No external contracts for local - will deploy mocks
      entropy: "0x0000000000000000000000000000000000000001", // Mock address
      entropyProvider: "0x0000000000000000000000000000000000000002", // Mock address
    },
    deploymentParams: {
      drawingDurationInSeconds: BigInt(3600), // 1 hour for local testing
      normalBallMax: BigInt(10), // Smaller range for easier testing
      bonusballMin: BigInt(3),
      lpEdgeTarget: ether(0.3),
      reserveRatio: ether(0.2),
      referralFee: ether(0.065),
      referralWinShare: ether(0.05),
      protocolFee: ether(0.01),
      protocolFeeThreshold: usdc(1),
      ticketPrice: usdc(1), // $1 for local testing
      maxReferrers: BigInt(5),
      entropyFee: ether(0.00005),
      minimumPayout: usdc(1),
      premiumTierWeights: [
        ether(0),
        ether(0.17),
        ether(0),
        ether(0.13),
        ether(0.12),
        ether(0.05),
        ether(0.05),
        ether(0.02),
        ether(0.02),
        ether(0.01),
        ether(0.04),
        ether(0.39),
      ],
      minPayoutTiers: [
        false, true, false, true, true, true, 
        true, true, true, true, true, true,
      ] as boolean[],
      bridgeName: "MegapotBridge",
      bridgeVersion: "1.0.0",
    },
    postDeployment: {
      multiSigAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", // First hardhat account
      initialDrawingTime: BigInt(Math.floor(Date.now() / 1000) + 3600), // Start 1 hour from now
      initialLPValue: usdc(10000), // $10k initial LP for testing
    },
    mocks: {
      usdcInitialSupply: usdc(1000000000), // 1B USDC for testing
      usdcName: "USD Coin (Local)",
      usdcSymbol: "USDC",
    },
  },
  
  base_sepolia: {
    network: {
      name: "sepolia-base",
      chainId: 84532,
      rpcUrl: process.env.SEPOLIA_RPC_URL,
    },
    externalContracts: {
      // No USDC address - will deploy mock
      entropy: "0x41c9e39574F40Ad34c79f1C99B66A45eFB830d4c", // Pyth Entropy on Sepolia
      entropyProvider: "0x6CC14824Ea2918f5De5C2f75A9Da968ad4BD6344", // Example provider address
    },
    deploymentParams: {
      drawingDurationInSeconds: BigInt(ONE_DAY_IN_SECONDS),
      normalBallMax: BigInt(30),
      bonusballMin: BigInt(5),
      lpEdgeTarget: ether(0.3),
      reserveRatio: ether(0.2),
      referralFee: ether(0.065),
      referralWinShare: ether(0.05),
      protocolFee: ether(0.01),
      protocolFeeThreshold: usdc(1),
      ticketPrice: usdc(1), // $1 for testnet
      maxReferrers: BigInt(5),
      entropyFee: ether(0.00005),
      minimumPayout: usdc(1),
      premiumTierWeights: [
        ether(0),
        ether(0.17),
        ether(0),
        ether(0.13),
        ether(0.12),
        ether(0.05),
        ether(0.05),
        ether(0.02),
        ether(0.02),
        ether(0.01),
        ether(0.04),
        ether(0.39),
      ],
      minPayoutTiers: [
        false, true, false, true, true, true, 
        true, true, true, true, true, true,
      ] as boolean[],
      bridgeName: "MegapotBridge",
      bridgeVersion: "1.0.0",
    },
    postDeployment: {
      multiSigAddress: "0x0000000000000000000000000000000000000000", // TODO: Replace with actual testnet multisig
      initialDrawingTime: BigInt(Math.floor(Date.now() / 1000) + Number(ONE_DAY_IN_SECONDS)), // Start 1 day from now
      initialLPValue: usdc(10000), // $10k initial LP for testing
    },
    mocks: {
      usdcInitialSupply: usdc(1000000000), // 1B USDC for testing
      usdcName: "USD Coin (Test)",
      usdcSymbol: "USDC",
    },
  },
  
  production: {
    network: {
      name: "base",
      chainId: 1,
      rpcUrl: process.env.MAINNET_RPC_URL,
    },
    externalContracts: {
      usdc: "0xA0b86a33E6441861820Bd41cba7a8e71EE43dD8e", // Real USDC on mainnet
      entropy: "0x8250f4aF4B972684F7b336503E2D6dFeDeB1487a", // Pyth Entropy on mainnet
      entropyProvider: "0x52DeaA1c84233F7bb8C8A45baeDE41091c616506", // Example provider address
    },
    deploymentParams: {
      drawingDurationInSeconds: BigInt(ONE_DAY_IN_SECONDS),
      normalBallMax: BigInt(30),
      bonusballMin: BigInt(5),
      lpEdgeTarget: ether(0.3),
      reserveRatio: ether(0.2),
      referralFee: ether(0.065),
      referralWinShare: ether(0.05),
      protocolFee: ether(0.01),
      protocolFeeThreshold: usdc(1),
      ticketPrice: usdc(5), // $5 for production
      maxReferrers: BigInt(5),
      entropyFee: ether(0.00005),
      minimumPayout: usdc(5), // Minimum $5 payout
      premiumTierWeights: [
        ether(0),
        ether(0.17),
        ether(0),
        ether(0.13),
        ether(0.12),
        ether(0.05),
        ether(0.05),
        ether(0.02),
        ether(0.02),
        ether(0.01),
        ether(0.04),
        ether(0.39),
      ],
      minPayoutTiers: [
        false, true, false, true, true, true, 
        true, true, true, true, true, true,
      ] as boolean[],
      bridgeName: "MegapotBridge",
      bridgeVersion: "1.0.0",
    },
    postDeployment: {
      multiSigAddress: "0x0000000000000000000000000000000000000000", // TODO: Replace with actual production multisig
      initialDrawingTime: BigInt(Math.floor(Date.now() / 1000) + 7 * Number(ONE_DAY_IN_SECONDS)), // Start 1 week from now
    },
  },
};

// Helper function to convert environment config to Ignition parameters format
export function environmentToIgnitionParams(env: DeploymentEnvironment) {
  return {
    // Network config
    networkName: env.network.name,
    chainId: env.network.chainId.toString(),
    
    // External contracts
    usdcAddress: env.externalContracts.usdc || "",
    entropyAddress: env.externalContracts.entropy,
    entropyProviderAddress: env.externalContracts.entropyProvider,
    
    // Core parameters (convert bigint to string for JSON)
    drawingDurationInSeconds: env.deploymentParams.drawingDurationInSeconds.toString(),
    normalBallMax: env.deploymentParams.normalBallMax.toString(),
    bonusballMin: env.deploymentParams.bonusballMin.toString(),
    lpEdgeTarget: env.deploymentParams.lpEdgeTarget.toString(),
    reserveRatio: env.deploymentParams.reserveRatio.toString(),
    referralFee: env.deploymentParams.referralFee.toString(),
    referralWinShare: env.deploymentParams.referralWinShare.toString(),
    protocolFee: env.deploymentParams.protocolFee.toString(),
    protocolFeeThreshold: env.deploymentParams.protocolFeeThreshold.toString(),
    ticketPrice: env.deploymentParams.ticketPrice.toString(),
    maxReferrers: env.deploymentParams.maxReferrers.toString(),
    entropyFee: env.deploymentParams.entropyFee.toString(),
    minimumPayout: env.deploymentParams.minimumPayout.toString(),
    premiumTierWeights: env.deploymentParams.premiumTierWeights.map(w => w.toString()),
    minPayoutTiers: env.deploymentParams.minPayoutTiers,
    bridgeName: env.deploymentParams.bridgeName,
    bridgeVersion: env.deploymentParams.bridgeVersion,
    
    // Post-deployment
    multiSigAddress: env.postDeployment.multiSigAddress,
    initialDrawingTime: env.postDeployment.initialDrawingTime?.toString() || "",
    initialLPValue: env.postDeployment.initialLPValue?.toString() || "",
    
    // Mock config (for testnet)
    usdcInitialSupply: env.mocks?.usdcInitialSupply.toString() || "",
    usdcName: env.mocks?.usdcName || "",
    usdcSymbol: env.mocks?.usdcSymbol || "",
  };
}