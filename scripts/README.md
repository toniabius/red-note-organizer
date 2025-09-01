# Scripts - Build and Deployment Automation

This folder contains **automation scripts** that help with building, deploying, and setting up the Red Note Organizer application. These scripts are like "recipes" that automate complex tasks so you don't have to do them manually.

## What This Code Does

The scripts folder contains **Node.js automation scripts** that handle repetitive and complex tasks. Think of them as "robots" that can:
- Set up your development environment automatically
- Build the application for different platforms
- Create installers for Windows, macOS, and Linux
- Deploy the application to distribution platforms

### Key Responsibilities

1. **Development Setup**: Automatically configure your development environment
2. **Build Automation**: Create production-ready application builds
3. **Installer Creation**: Generate platform-specific installers
4. **Deployment**: Publish releases to app stores or download servers
5. **Environment Management**: Handle different build configurations

## Folder Structure

```
scripts/
├── setup-dev.js          # Sets up development environment
├── build-installer.js    # Creates platform-specific installers
└── deploy.js             # Handles deployment and publishing
```

## How It Works (For Entry-Level Engineers)

### **Node.js Scripts**
These are JavaScript files that run in Node.js (not in the browser). They can:
- Execute command-line programs
- Read and write files
- Make network requests
- Interact with the operating system

### **Script Execution**
Scripts are run from the command line:
```bash
# Run a script
node scripts/setup-dev.js

# Or through npm (if defined in package.json)
npm run setup-dev
```

## Script Files Explained

### **setup-dev.js** - Development Environment Setup

This script automates the initial setup process for new developers:

```javascript
// Example of what this script might do:
async function setupDevelopment() {
  console.log('🚀 Setting up Red Note Organizer development environment...');
  
  // 1. Install dependencies for all packages
  await runCommand('npm run install:all');
  
  // 2. Create necessary directories
  await createDirectory('./backend/data');
  await createDirectory('./frontend/build');
  
  // 3. Copy environment file templates
  await copyFile('.env.example', '.env');
  
  // 4. Initialize database
  await runCommand('npm run db:migrate');
  
  // 5. Run initial tests
  await runCommand('npm test');
  
  console.log('✅ Development environment ready!');
}
```

**What it does:**
- Installs all dependencies for frontend, backend, and shared packages
- Creates necessary folders and files
- Sets up environment variables
- Initializes the database
- Verifies everything works with a test run

### **build-installer.js** - Platform-Specific Installer Creation

This script creates installers for different operating systems:

```javascript
// Example of what this script might do:
async function buildInstallers() {
  console.log('📦 Building installers for all platforms...');
  
  // 1. Clean previous builds
  await runCommand('npm run clean');
  
  // 2. Build all components
  await runCommand('npm run build:prod');
  
  // 3. Create Windows installer
  if (shouldBuildWindows()) {
    console.log('🪟 Building Windows installer...');
    await runCommand('npm run package:win');
  }
  
  // 4. Create macOS installer
  if (shouldBuildMacOS()) {
    console.log('🍎 Building macOS installer...');
    await runCommand('npm run package:mac');
  }
  
  // 5. Create Linux installer
  if (shouldBuildLinux()) {
    console.log('🐧 Building Linux installer...');
    await runCommand('npm run package:linux');
  }
  
  console.log('✅ All installers created successfully!');
}
```

**What it does:**
- Builds the application for production
- Creates `.exe` installers for Windows
- Creates `.dmg` and `.app` files for macOS
- Creates `.AppImage` and `.deb` files for Linux
- Signs the applications for security (if certificates are available)

### **deploy.js** - Deployment and Publishing

This script handles publishing releases:

```javascript
// Example of what this script might do:
async function deployRelease() {
  console.log('🚀 Deploying Red Note Organizer release...');
  
  // 1. Verify build quality
  await runTests();
  await runSecurityChecks();
  
  // 2. Create release notes
  const releaseNotes = await generateReleaseNotes();
  
  // 3. Upload to GitHub Releases
  await uploadToGitHub(releaseNotes);
  
  // 4. Update auto-updater configuration
  await updateAutoUpdaterConfig();
  
  // 5. Notify team
  await sendNotification('New release deployed!');
  
  console.log('✅ Release deployed successfully!');
}
```

**What it does:**
- Runs final quality checks
- Creates release notes from git commits
- Uploads installers to GitHub Releases
- Updates the auto-updater system
- Notifies the team about the new release

## Common Script Patterns

### **Command Execution**
```javascript
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

async function runCommand(command) {
  console.log(`Running: ${command}`);
  try {
    const { stdout, stderr } = await execAsync(command);
    if (stdout) console.log(stdout);
    if (stderr) console.error(stderr);
  } catch (error) {
    console.error(`Error running command: ${error.message}`);
    process.exit(1);
  }
}
```

### **File Operations**
```javascript
const fs = require('fs').promises;
const path = require('path');

async function copyFile(source, destination) {
  try {
    await fs.copyFile(source, destination);
    console.log(`✅ Copied ${source} to ${destination}`);
  } catch (error) {
    console.error(`❌ Failed to copy file: ${error.message}`);
  }
}

async function createDirectory(dirPath) {
  try {
    await fs.mkdir(dirPath, { recursive: true });
    console.log(`✅ Created directory: ${dirPath}`);
  } catch (error) {
    console.error(`❌ Failed to create directory: ${error.message}`);
  }
}
```

### **Environment Detection**
```javascript
function shouldBuildWindows() {
  return process.platform === 'win32' || process.env.BUILD_ALL === 'true';
}

function shouldBuildMacOS() {
  return process.platform === 'darwin' || process.env.BUILD_ALL === 'true';
}

function shouldBuildLinux() {
  return process.platform === 'linux' || process.env.BUILD_ALL === 'true';
}
```

## Usage Examples

### **Setting Up Development**
```bash
# New developer joining the project
node scripts/setup-dev.js

# Or through npm script
npm run setup-dev
```

### **Building for Release**
```bash
# Build installers for current platform
node scripts/build-installer.js

# Build for all platforms (CI/CD)
BUILD_ALL=true node scripts/build-installer.js
```

### **Deploying a Release**
```bash
# Deploy to production
node scripts/deploy.js

# Deploy with specific version
VERSION=1.2.0 node scripts/deploy.js
```

## Benefits of Automation Scripts

### 1. **Consistency**
- Everyone follows the same build process
- Reduces human error
- Ensures reproducible builds

### 2. **Time Saving**
- Automates repetitive tasks
- Reduces setup time for new developers
- Faster release cycles

### 3. **Quality Assurance**
- Runs tests automatically
- Performs security checks
- Validates builds before deployment

### 4. **Documentation**
- Scripts serve as executable documentation
- Show exactly what steps are needed
- Easy to understand and modify

## Environment Variables

Scripts often use environment variables for configuration:

```bash
# Development setup
NODE_ENV=development
DATABASE_PATH=./data/dev.sqlite

# Production build
NODE_ENV=production
BUILD_ALL=true
SIGN_CERTIFICATES=true

# Deployment
GITHUB_TOKEN=your_github_token
DEPLOY_TARGET=production
```

These automation scripts make the Red Note Organizer development and deployment process smooth, reliable, and accessible to developers of all experience levels.