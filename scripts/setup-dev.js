#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class DevSetup {
  constructor() {
    this.rootDir = process.cwd();
  }

  async setup() {
    console.log('🚀 Setting up Red Note Organizer development environment...\n');
    
    try {
      await this.checkPrerequisites();
      await this.installDependencies();
      await this.setupEnvironment();
      await this.buildShared();
      await this.verifySetup();
      
      console.log('\n✅ Development environment setup completed!');
      this.printNextSteps();
      
    } catch (error) {
      console.error('\n❌ Setup failed:', error.message);
      process.exit(1);
    }
  }

  async checkPrerequisites() {
    console.log('📋 Checking prerequisites...');
    
    // Check Node.js version
    const nodeVersion = process.version;
    const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
    
    if (majorVersion < 16) {
      throw new Error(`Node.js 16+ required, found ${nodeVersion}`);
    }
    
    console.log(`  ✓ Node.js ${nodeVersion}`);
    
    // Check npm
    try {
      const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
      console.log(`  ✓ npm ${npmVersion}`);
    } catch (error) {
      throw new Error('npm not found');
    }
  }

  async installDependencies() {
    console.log('\n📦 Installing dependencies...');
    
    // Install root dependencies
    console.log('  Installing root dependencies...');
    this.runCommand('npm install');
    
    // Install workspace dependencies
    console.log('  Installing workspace dependencies...');
    this.runCommand('npm run install:all');
  }

  async setupEnvironment() {
    console.log('\n⚙️  Setting up environment...');
    
    // Create .env files if they don't exist
    const envFiles = [
      { path: 'backend/.env', template: 'backend/.env.example' }
    ];
    
    envFiles.forEach(({ path: envPath, template }) => {
      const fullPath = path.join(this.rootDir, envPath);
      const templatePath = path.join(this.rootDir, template);
      
      if (!fs.existsSync(fullPath) && fs.existsSync(templatePath)) {
        fs.copyFileSync(templatePath, fullPath);
        console.log(`  ✓ Created ${envPath}`);
      }
    });
    
    // Create data directory
    const dataDir = path.join(this.rootDir, 'backend/data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
      console.log('  ✓ Created backend/data directory');
    }
  }

  async buildShared() {
    console.log('\n🔨 Building shared types...');
    this.runCommand('npm run build:shared');
  }

  async verifySetup() {
    console.log('\n🔍 Verifying setup...');
    
    // Check if all builds work
    try {
      this.runCommand('npm run build:backend');
      console.log('  ✓ Backend builds successfully');
    } catch (error) {
      throw new Error('Backend build failed');
    }
    
    // Run tests
    try {
      this.runCommand('npm run test:backend');
      console.log('  ✓ Backend tests pass');
    } catch (error) {
      console.log('  ⚠️  Some backend tests failed (this may be expected)');
    }
  }

  runCommand(command) {
    execSync(command, { stdio: 'inherit', cwd: this.rootDir });
  }

  printNextSteps() {
    console.log('\n🎯 Next steps:');
    console.log('  1. Start development servers:');
    console.log('     npm run dev');
    console.log('');
    console.log('  2. Or start individual services:');
    console.log('     npm run dev:backend    # Start backend API');
    console.log('     npm run dev:frontend   # Start React app');
    console.log('');
    console.log('  3. Build for production:');
    console.log('     npm run build:prod');
    console.log('');
    console.log('  4. Package as desktop app:');
    console.log('     npm run package');
    console.log('');
    console.log('  5. Run tests:');
    console.log('     npm test');
  }
}

// Run if called directly
if (require.main === module) {
  const setup = new DevSetup();
  setup.setup().catch(console.error);
}

module.exports = DevSetup;