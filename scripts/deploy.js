#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class Deployer {
  constructor() {
    this.version = this.getVersion();
    this.platform = process.platform;
    this.releaseDir = path.join(process.cwd(), 'release');
  }

  getVersion() {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    return packageJson.version;
  }

  async deploy() {
    console.log(`🚀 Deploying Red Note Organizer v${this.version}...\n`);
    
    try {
      await this.validateEnvironment();
      await this.buildApplication();
      await this.packageApplication();
      await this.generateChecksums();
      await this.createReleaseNotes();
      
      console.log('\n✅ Deployment completed successfully!');
      this.printDeploymentInfo();
      
    } catch (error) {
      console.error('\n❌ Deployment failed:', error.message);
      process.exit(1);
    }
  }

  async validateEnvironment() {
    console.log('🔍 Validating environment...');
    
    // Check if we're in a clean git state
    try {
      const gitStatus = execSync('git status --porcelain', { encoding: 'utf8' });
      if (gitStatus.trim()) {
        console.log('  ⚠️  Warning: Working directory has uncommitted changes');
      } else {
        console.log('  ✓ Git working directory is clean');
      }
    } catch (error) {
      console.log('  ⚠️  Warning: Not in a git repository');
    }
    
    // Check version tag
    try {
      const currentTag = execSync(`git tag -l "v${this.version}"`, { encoding: 'utf8' }).trim();
      if (!currentTag) {
        console.log(`  ⚠️  Warning: No git tag found for version v${this.version}`);
      } else {
        console.log(`  ✓ Git tag v${this.version} exists`);
      }
    } catch (error) {
      // Ignore git errors
    }
  }

  async buildApplication() {
    console.log('\n🔨 Building application...');
    
    // Clean previous builds
    this.runCommand('npm run clean');
    
    // Run full production build
    this.runCommand('npm run build:prod');
    
    console.log('  ✓ Application built successfully');
  }

  async packageApplication() {
    console.log('\n📦 Packaging application...');
    
    // Package for all platforms or current platform
    const packageAll = process.argv.includes('--all-platforms');
    
    if (packageAll) {
      console.log('  Packaging for all platforms...');
      this.runCommand('npm run package:win');
      this.runCommand('npm run package:mac');
      this.runCommand('npm run package:linux');
    } else {
      console.log(`  Packaging for ${this.platform}...`);
      this.runCommand('npm run package');
    }
    
    console.log('  ✓ Application packaged successfully');
  }

  async generateChecksums() {
    console.log('\n🔐 Generating checksums...');
    
    if (!fs.existsSync(this.releaseDir)) {
      console.log('  ⚠️  No release directory found, skipping checksums');
      return;
    }
    
    const files = fs.readdirSync(this.releaseDir)
      .filter(file => !file.endsWith('.txt') && !file.endsWith('.md'));
    
    if (files.length === 0) {
      console.log('  ⚠️  No release files found, skipping checksums');
      return;
    }
    
    const crypto = require('crypto');
    const checksums = [];
    
    files.forEach(file => {
      const filePath = path.join(this.releaseDir, file);
      const fileBuffer = fs.readFileSync(filePath);
      const hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
      checksums.push(`${hash}  ${file}`);
      console.log(`  ✓ ${file}`);
    });
    
    const checksumFile = path.join(this.releaseDir, 'SHA256SUMS.txt');
    fs.writeFileSync(checksumFile, checksums.join('\n') + '\n');
    
    console.log(`  ✓ Checksums written to SHA256SUMS.txt`);
  }

  async createReleaseNotes() {
    console.log('\n📝 Creating release notes...');
    
    const releaseNotesPath = path.join(this.releaseDir, 'RELEASE_NOTES.md');
    
    const releaseNotes = `# Red Note Organizer v${this.version}

## Release Information

- **Version**: ${this.version}
- **Release Date**: ${new Date().toISOString().split('T')[0]}
- **Platform**: ${this.platform}

## Installation

### Windows
1. Download the \`.exe\` installer
2. Run the installer and follow the setup wizard
3. Launch Red Note Organizer from the Start Menu

### macOS
1. Download the \`.dmg\` file
2. Open the DMG and drag Red Note Organizer to Applications
3. Launch from Applications folder

### Linux
1. Download the \`.AppImage\` file
2. Make it executable: \`chmod +x Red-Note-Organizer-${this.version}.AppImage\`
3. Run the AppImage

## Features

- Import and organize Red Note posts by time period
- Automatic categorization into to-do, info, tutorial, and cute lists
- Smart date extraction for deadlines and events
- Manual categorization and custom categories
- Search and filtering capabilities
- Export functionality (JSON, CSV, Markdown)
- Cross-platform desktop application

## System Requirements

- **Operating System**: Windows 10+, macOS 10.14+, or Linux (64-bit)
- **Memory**: 4GB RAM minimum, 8GB recommended
- **Storage**: 500MB available space
- **Network**: Internet connection required for Red Note API access

## Verification

To verify the integrity of downloaded files, check the SHA256 checksums:

\`\`\`bash
sha256sum -c SHA256SUMS.txt
\`\`\`

## Support

For issues and support:
- GitHub Issues: [Repository Issues](https://github.com/your-username/red-note-organizer/issues)
- Documentation: [User Guide](https://github.com/your-username/red-note-organizer/wiki)

## Changelog

See [CHANGELOG.md](../CHANGELOG.md) for detailed changes in this release.
`;

    fs.writeFileSync(releaseNotesPath, releaseNotes);
    console.log('  ✓ Release notes created');
  }

  runCommand(command) {
    console.log(`    Running: ${command}`);
    execSync(command, { stdio: 'inherit' });
  }

  printDeploymentInfo() {
    console.log('\n📊 Deployment Summary:');
    console.log(`  Version: ${this.version}`);
    console.log(`  Platform: ${this.platform}`);
    
    if (fs.existsSync(this.releaseDir)) {
      const files = fs.readdirSync(this.releaseDir);
      const totalSize = files.reduce((size, file) => {
        const filePath = path.join(this.releaseDir, file);
        return size + fs.statSync(filePath).size;
      }, 0);
      
      console.log(`  Files: ${files.length}`);
      console.log(`  Total size: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Output: ${this.releaseDir}`);
      
      console.log('\n📁 Generated files:');
      files.forEach(file => {
        const filePath = path.join(this.releaseDir, file);
        const stats = fs.statSync(filePath);
        const size = (stats.size / 1024 / 1024).toFixed(2);
        console.log(`    ${file} (${size} MB)`);
      });
    }
    
    console.log('\n🎉 Ready for distribution!');
  }
}

// Run if called directly
if (require.main === module) {
  const deployer = new Deployer();
  deployer.deploy().catch(console.error);
}

module.exports = Deployer;