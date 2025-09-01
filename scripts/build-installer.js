#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class InstallerBuilder {
  constructor() {
    this.platform = process.platform;
    this.arch = process.arch;
    this.version = this.getVersion();
  }

  getVersion() {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    return packageJson.version;
  }

  async build() {
    console.log(`Building installer for ${this.platform} ${this.arch}...`);
    
    try {
      // Clean previous builds
      console.log('Cleaning previous builds...');
      this.runCommand('npm run clean');
      
      // Build the application
      console.log('Building application...');
      this.runCommand('npm run build');
      
      // Package for current platform
      console.log('Packaging application...');
      await this.packageForPlatform();
      
      console.log('✅ Build completed successfully!');
      this.printBuildInfo();
      
    } catch (error) {
      console.error('❌ Build failed:', error.message);
      process.exit(1);
    }
  }

  async packageForPlatform() {
    switch (this.platform) {
      case 'win32':
        this.runCommand('npm run package:win');
        break;
      case 'darwin':
        this.runCommand('npm run package:mac');
        break;
      case 'linux':
        this.runCommand('npm run package:linux');
        break;
      default:
        throw new Error(`Unsupported platform: ${this.platform}`);
    }
  }

  runCommand(command) {
    console.log(`Running: ${command}`);
    execSync(command, { stdio: 'inherit' });
  }

  printBuildInfo() {
    const releaseDir = path.join(process.cwd(), 'release');
    
    if (fs.existsSync(releaseDir)) {
      const files = fs.readdirSync(releaseDir);
      console.log('\n📦 Generated files:');
      files.forEach(file => {
        const filePath = path.join(releaseDir, file);
        const stats = fs.statSync(filePath);
        const size = (stats.size / 1024 / 1024).toFixed(2);
        console.log(`  - ${file} (${size} MB)`);
      });
    }
    
    console.log(`\n🎉 Red Note Organizer v${this.version} built successfully!`);
    console.log(`Platform: ${this.platform} ${this.arch}`);
    console.log(`Output directory: ${releaseDir}`);
  }
}

// Run if called directly
if (require.main === module) {
  const builder = new InstallerBuilder();
  builder.build().catch(console.error);
}

module.exports = InstallerBuilder;