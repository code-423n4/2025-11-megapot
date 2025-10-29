#!/usr/bin/env ts-node

import { exec } from "child_process";
import { promisify } from "util";
import { existsSync } from "fs";
import { join } from "path";

const execAsync = promisify(exec);

// Colors for console output
const colors = {
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

interface DeploymentOptions {
  environment: 'base_sepolia' | 'base' | 'localhost';
  verify?: boolean;
  deploymentId?: string;
  dryRun?: boolean;
}

async function deploy(options: DeploymentOptions) {
  const { environment, verify = false, deploymentId, dryRun = false } = options;
  
  console.log(`${colors.bold}${colors.blue}🚀 Starting Jackpot System Deployment${colors.reset}`);
  console.log(`${colors.yellow}Environment: ${environment}${colors.reset}`);
  console.log(`${colors.yellow}Verify contracts: ${verify ? 'Yes' : 'No'}${colors.reset}`);
  
  if (dryRun) {
    console.log(`${colors.yellow}DRY RUN MODE - No actual deployment will occur${colors.reset}`);
  }
  
  // Check if parameter file exists
  const parameterFile = join(__dirname, `../ignition/parameters/${environment}.json`);

  if (!existsSync(parameterFile)) {
    console.error(`${colors.red}❌ Parameter file not found: ${parameterFile}${colors.reset}`);
    console.log(`${colors.yellow}💡 Run 'npm run generate-params' to create parameter files${colors.reset}`);
    process.exit(1);
  }
  
  // Determine network name
  let networkName: string;
  switch (environment) {
    case 'base_sepolia':
      networkName = 'base_sepolia';
      break;
    case 'base':
      networkName = 'base';
      break;
    case 'localhost':
      networkName = 'localhost';
      break;
    default:
      throw new Error(`Unknown environment: ${environment}`);
  }
  
  console.log(`${colors.yellow}Network: ${networkName}${colors.reset}`);
  
  // Check if localhost node is needed
  if (environment === 'localhost') {
    console.log(`${colors.yellow}📝 Make sure you have a local Hardhat node running:${colors.reset}`);
    console.log(`${colors.blue}   npm run chain${colors.reset}`);
    console.log(`${colors.yellow}   (Run this in a separate terminal)${colors.reset}\n`);
  }
  
  // Build deployment command
  let deployCommand = `npx hardhat ignition deploy ./ignition/modules/JackpotSystem.ts --network ${networkName} --parameters "${parameterFile}"`;
  
  if (verify && environment !== 'localhost') {
    deployCommand += ' --verify';
  }
  
  if (deploymentId) {
    deployCommand += ` --deployment-id ${deploymentId}`;
  }
  
  console.log(`${colors.blue}Command: ${deployCommand}${colors.reset}`);
  
  if (dryRun) {
    console.log(`${colors.green}✅ Dry run completed - deployment command ready${colors.reset}`);
    return;
  }
  
  try {
    console.log(`${colors.yellow}⏳ Executing deployment...${colors.reset}`);

    const { stdout, stderr } = await execAsync(deployCommand, { 
      cwd: join(__dirname, '..'),
      maxBuffer: 1024 * 1024 * 10 // 10MB buffer for large outputs
    });

    if (stderr) {
      console.log(`${colors.yellow}Warnings/Info:${colors.reset}`);
      console.log(stderr);
    }
    
    console.log(`${colors.green}Deployment Output:${colors.reset}`);
    console.log(stdout);
    
    console.log(`${colors.bold}${colors.green}🎉 Deployment completed successfully!${colors.reset}`);
    
    // Additional post-deployment information
    console.log(`\n${colors.blue}📋 Post-Deployment Checklist:${colors.reset}`);
    console.log('1. ✅ All contracts deployed and initialized');
    console.log('2. ✅ Ownership transferred to multisig');
    console.log('3. 📝 Save deployment addresses for frontend integration');
    console.log('4. 🔍 Verify contract functionality on block explorer');
    if (environment === 'base_sepolia') {
      console.log('5. 🧪 Run integration tests against deployed contracts');
    }
    if (environment === 'base') {
      console.log('5. 🚨 Notify team of production deployment completion');
      console.log('6. 📊 Monitor contract interactions and gas usage');
    }
    
  } catch (error: any) {
    console.error(`${colors.red}❌ Deployment failed:${colors.reset}`);
    console.error(error.message);
    
    if (error.stdout) {
      console.log(`${colors.yellow}Output:${colors.reset}`);
      console.log(error.stdout);
    }
    
    if (error.stderr) {
      console.log(`${colors.yellow}Error Details:${colors.reset}`);
      console.log(error.stderr);
    }
    
    console.log(`\n${colors.blue}🛠️ Troubleshooting Tips:${colors.reset}`);
    console.log('1. Check your .env file has correct RPC URLs and private key');
    console.log('2. Ensure your account has sufficient ETH for gas fees');
    console.log('3. Verify external contract addresses in parameter files');
    console.log('4. Check if multisig address is correctly set');
    console.log('5. Review parameter values for any formatting issues');
    
    process.exit(1);
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log(`${colors.blue}Jackpot System Deployment Script${colors.reset}`);
    console.log('\nUsage: npm run deploy <environment> [options]');
    console.log('\nEnvironments:');
    console.log('  base_sepolia     Deploy to Base Sepolia testnet');
    console.log('  base  Deploy to Base mainnet');
    console.log('  local       Deploy to localhost (requires running: npm run chain)');
    console.log('\nOptions:');
    console.log('  --verify              Verify contracts on Etherscan');
    console.log('  --deployment-id <id>  Custom deployment ID');
    console.log('  --dry-run             Show command without executing');
    console.log('\nExamples:');
    console.log('  npm run deploy testnet --verify');
    console.log('  npm run deploy production --verify --deployment-id mainnet-v1');
    console.log('  npm run deploy local --dry-run');
    console.log('\nFor local deployment:');
    console.log('  1. Terminal 1: npm run chain');
    console.log('  2. Terminal 2: npm run deploy:local');
    process.exit(0);
  }
  
  const environment = args[0] as 'base_sepolia' | 'base' | 'localhost';
  
  if (!['base_sepolia', 'base', 'localhost'].includes(environment)) {
    console.error(`${colors.red}❌ Invalid environment: ${environment}${colors.reset}`);
    console.error('Valid environments: base_sepolia, base, localhost');
    process.exit(1);
  }
  
  const options: DeploymentOptions = {
    environment,
    verify: args.includes('--verify'),
    dryRun: args.includes('--dry-run'),
  };
  
  // Parse deployment ID
  const deploymentIdIndex = args.indexOf('--deployment-id');
  if (deploymentIdIndex !== -1 && deploymentIdIndex + 1 < args.length) {
    options.deploymentId = args[deploymentIdIndex + 1];
  }
  
  await deploy(options);
}

// Handle script execution
if (require.main === module) {
  main().catch(console.error);
}

export { deploy, DeploymentOptions };