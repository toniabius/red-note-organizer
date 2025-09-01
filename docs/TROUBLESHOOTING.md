# Red Note Organizer Troubleshooting Guide

## Table of Contents

1. [Installation Issues](#installation-issues)
2. [Import Problems](#import-problems)
3. [Performance Issues](#performance-issues)
4. [Categorization Problems](#categorization-problems)
5. [Database Issues](#database-issues)
6. [Export Problems](#export-problems)
7. [UI/Display Issues](#uidisplay-issues)
8. [Network and Connectivity](#network-and-connectivity)
9. [Error Messages](#error-messages)
10. [Data Recovery](#data-recovery)
11. [Advanced Troubleshooting](#advanced-troubleshooting)

## Installation Issues

### Application Won't Start

**Symptoms**: Application fails to launch or crashes immediately

**Possible Causes & Solutions**:

1. **Missing Dependencies**
   ```bash
   # Check Node.js version (requires 18+)
   node --version
   
   # Reinstall dependencies
   npm run install:all
   ```

2. **Permission Issues (macOS/Linux)**
   ```bash
   # Make executable
   chmod +x red-note-organizer
   
   # Run with proper permissions
   sudo ./red-note-organizer
   ```

3. **Antivirus Blocking (Windows)**
   - Add Red Note Organizer to antivirus whitelist
   - Temporarily disable real-time protection during installation
   - Check Windows Defender quarantine

4. **Corrupted Installation**
   - Uninstall completely
   - Clear application data folder
   - Reinstall from fresh download

### Database Initialization Fails

**Symptoms**: "Database connection failed" or "Cannot create database"

**Solutions**:

1. **Check Disk Space**
   - Ensure at least 1GB free space
   - Clear temporary files if needed

2. **File Permissions**
   ```bash
   # Check data directory permissions
   ls -la ~/.red-note-organizer/
   
   # Fix permissions if needed
   chmod 755 ~/.red-note-organizer/
   chmod 644 ~/.red-note-organizer/data/*
   ```

3. **Reset Database**
   ```bash
   # Backup existing data first
   cp ~/.red-note-organizer/data/red-note-organizer.db backup.db
   
   # Delete and recreate
   rm ~/.red-note-organizer/data/red-note-organizer.db
   # Restart application to recreate
   ```

## Import Problems

### Cannot Connect to Red Note

**Symptoms**: "Connection failed" or "Authentication error"

**Diagnostic Steps**:

1. **Check Internet Connection**
   ```bash
   # Test connectivity
   ping xiaohongshu.com
   curl -I https://xiaohongshu.com
   ```

2. **Verify Session Token**
   - Log into Red Note in browser
   - Check if session is still valid
   - Obtain fresh session token

3. **Network Proxy/Firewall**
   - Check corporate firewall settings
   - Disable VPN temporarily
   - Try different network connection

**Solutions**:

1. **Update Authentication**
   - Go to Settings → Import → Red Note Authentication
   - Clear existing credentials
   - Re-authenticate with fresh session

2. **Adjust Timeout Settings**
   - Increase connection timeout in settings
   - Reduce batch size for imports
   - Enable retry mechanism

### Import Stalls or Fails Partially

**Symptoms**: Import stops partway through or some posts fail

**Diagnostic Information to Collect**:
- Import log files (Help → View Logs)
- Network speed and stability
- Number of posts being imported
- Time period of import

**Solutions**:

1. **Reduce Import Scope**
   ```
   Instead of: 1 month (potentially 1000+ posts)
   Try: 1 week chunks (200-300 posts)
   ```

2. **Check Rate Limiting**
   - Red Note may limit API requests
   - Increase delay between requests in settings
   - Import during off-peak hours

3. **Resume Failed Import**
   - Use "Resume Import" feature
   - Check which posts failed in import log
   - Retry specific date ranges

### Posts Import but Aren't Categorized

**Symptoms**: Posts appear in "Uncategorized" section

**Solutions**:

1. **Check Categorization Settings**
   - Verify NLP service is enabled
   - Check categorization confidence threshold
   - Review custom categorization rules

2. **Manual Categorization**
   - Select uncategorized posts
   - Use bulk categorization tool
   - Train system with manual examples

3. **Language Detection Issues**
   - Check if posts are in supported languages
   - Adjust language detection settings
   - Add custom keywords for categories

## Performance Issues

### Application Runs Slowly

**Symptoms**: Slow loading, laggy interface, high memory usage

**Diagnostic Steps**:

1. **Check System Resources**
   ```bash
   # Check memory usage
   top -p $(pgrep red-note-organizer)
   
   # Check disk usage
   df -h
   du -sh ~/.red-note-organizer/
   ```

2. **Database Size**
   ```bash
   # Check database size
   ls -lh ~/.red-note-organizer/data/red-note-organizer.db
   
   # Check number of posts
   sqlite3 ~/.red-note-organizer/data/red-note-organizer.db "SELECT COUNT(*) FROM posts;"
   ```

**Solutions**:

1. **Optimize Database**
   - Go to Settings → Advanced → Optimize Database
   - This rebuilds indexes and cleans up unused space

2. **Reduce Display Load**
   - Enable pagination (Settings → Display → Posts per page: 50)
   - Disable image previews for large datasets
   - Use list view instead of grid view

3. **Archive Old Data**
   - Export posts older than 6 months
   - Delete old posts from active database
   - Keep archives for reference

4. **Increase Memory Allocation**
   ```bash
   # For Electron app, increase memory limit
   export NODE_OPTIONS="--max-old-space-size=4096"
   ```

### Search is Slow

**Symptoms**: Search takes more than 5 seconds to return results

**Solutions**:

1. **Rebuild Search Index**
   - Go to Settings → Advanced → Rebuild Search Index
   - This may take several minutes for large datasets

2. **Use More Specific Search Terms**
   - Use exact phrases in quotes
   - Apply category filters before searching
   - Use date range filters

3. **Check Database Indexes**
   ```sql
   -- Run in database console (Settings → Advanced → Database Console)
   ANALYZE;
   REINDEX;
   ```

## Categorization Problems

### Incorrect Auto-Categorization

**Symptoms**: Posts consistently categorized in wrong categories

**Solutions**:

1. **Adjust Confidence Threshold**
   - Lower threshold: More posts categorized, potentially less accurate
   - Higher threshold: Fewer auto-categorizations, more accurate

2. **Train the System**
   - Manually correct 10-20 miscategorized posts
   - System learns from your corrections
   - Review and approve suggested categorizations

3. **Custom Rules**
   - Create keyword-based rules for specific content
   - Set up category exclusions
   - Define priority rules for overlapping categories

### Missing Categories

**Symptoms**: Expected categories don't appear or are empty

**Solutions**:

1. **Check Category Settings**
   - Verify categories are enabled
   - Check if categories were accidentally deleted
   - Restore from category templates if needed

2. **Review Categorization Rules**
   - Check if rules are too restrictive
   - Verify keyword lists are comprehensive
   - Test rules with sample posts

### Date Extraction Issues

**Symptoms**: Deadlines not detected or incorrect dates extracted

**Common Patterns Not Recognized**:
- Mixed language dates (Chinese + English)
- Relative dates ("next week", "tomorrow")
- Implied dates ("weekend", "holiday")

**Solutions**:

1. **Manual Date Setting**
   - Open post details
   - Set deadline manually
   - Add to custom date patterns if recurring

2. **Improve Date Recognition**
   - Add custom date patterns in settings
   - Report unrecognized patterns for future updates
   - Use standardized date formats when possible

## Database Issues

### Database Corruption

**Symptoms**: "Database is locked", "Database file is corrupt", or crashes when accessing data

**Recovery Steps**:

1. **Check Database Integrity**
   ```bash
   sqlite3 ~/.red-note-organizer/data/red-note-organizer.db "PRAGMA integrity_check;"
   ```

2. **Backup Current Database**
   ```bash
   cp ~/.red-note-organizer/data/red-note-organizer.db backup-$(date +%Y%m%d).db
   ```

3. **Repair Database**
   ```bash
   # Create new database from dump
   sqlite3 backup.db ".dump" | sqlite3 repaired.db
   
   # Replace original with repaired version
   mv repaired.db ~/.red-note-organizer/data/red-note-organizer.db
   ```

4. **If Repair Fails**
   - Restore from automatic backup (Settings → Backups)
   - Import from exported data
   - Start fresh and re-import from Red Note

### Database Lock Issues

**Symptoms**: "Database is locked" error messages

**Solutions**:

1. **Close All Application Instances**
   ```bash
   # Kill all processes
   pkill red-note-organizer
   
   # Wait 30 seconds, then restart
   ```

2. **Check for Zombie Processes**
   ```bash
   # Find processes using database
   lsof ~/.red-note-organizer/data/red-note-organizer.db
   
   # Kill specific processes if needed
   kill -9 <process_id>
   ```

3. **Remove Lock Files**
   ```bash
   # Remove SQLite lock files
   rm ~/.red-note-organizer/data/red-note-organizer.db-wal
   rm ~/.red-note-organizer/data/red-note-organizer.db-shm
   ```

## Export Problems

### Export Fails or Produces Empty Files

**Symptoms**: Export process completes but file is empty or corrupted

**Diagnostic Steps**:

1. **Check Export Filters**
   - Verify date range includes posts
   - Check category filters aren't too restrictive
   - Ensure "Include completed items" is checked if needed

2. **Test with Smaller Dataset**
   - Try exporting just one category
   - Export recent posts only
   - Use different export format

**Solutions**:

1. **Clear Export Cache**
   - Go to Settings → Advanced → Clear Export Cache
   - Retry export

2. **Check Disk Space**
   - Ensure sufficient space for export file
   - Large exports may require several GB

3. **Alternative Export Methods**
   - Try different export format (JSON instead of CSV)
   - Export in smaller chunks
   - Use database export tool directly

### Export Format Issues

**Symptoms**: Exported data doesn't open correctly in target application

**Solutions**:

1. **CSV Issues**
   - Check character encoding (UTF-8 recommended)
   - Verify delimiter settings match target application
   - Handle special characters in content

2. **JSON Issues**
   - Validate JSON format using online validator
   - Check for escaped characters
   - Ensure proper UTF-8 encoding

3. **Markdown Issues**
   - Check if images are included/linked correctly
   - Verify markdown syntax compatibility
   - Test with different markdown viewers

## UI/Display Issues

### Interface Elements Not Displaying

**Symptoms**: Missing buttons, blank screens, or layout issues

**Solutions**:

1. **Clear Application Cache**
   - Go to Settings → Advanced → Clear Cache
   - Restart application

2. **Reset UI Settings**
   - Go to Settings → Interface → Reset to Defaults
   - Restart application

3. **Check Display Settings**
   - Verify screen resolution compatibility
   - Check display scaling settings
   - Try different zoom levels

### Images Not Loading

**Symptoms**: Post images show as broken links or don't display

**Solutions**:

1. **Check Image Cache**
   - Clear image cache in settings
   - Re-download images for posts

2. **Network Issues**
   - Verify internet connection for external images
   - Check if Red Note images are still accessible

3. **Storage Issues**
   - Check available disk space
   - Verify image storage directory permissions

## Network and Connectivity

### Proxy/Firewall Issues

**Symptoms**: Cannot connect to Red Note or other external services

**Solutions**:

1. **Configure Proxy Settings**
   - Go to Settings → Network → Proxy Configuration
   - Enter corporate proxy details if applicable

2. **Firewall Configuration**
   - Allow Red Note Organizer through firewall
   - Open required ports (typically 80, 443)

3. **Certificate Issues**
   - Update system certificates
   - Add corporate certificates if needed

### VPN Compatibility

**Symptoms**: Connection issues when VPN is active

**Solutions**:

1. **VPN Split Tunneling**
   - Configure VPN to exclude Red Note domains
   - Allow direct connection for xiaohongshu.com

2. **DNS Issues**
   - Use public DNS servers (8.8.8.8, 1.1.1.1)
   - Clear DNS cache

## Error Messages

### Common Error Codes and Solutions

#### ERR_NETWORK_TIMEOUT
**Cause**: Network request took too long
**Solution**: 
- Check internet connection
- Increase timeout in settings
- Try during off-peak hours

#### ERR_INVALID_SESSION
**Cause**: Red Note session expired
**Solution**:
- Re-authenticate with Red Note
- Clear stored credentials
- Obtain fresh session token

#### ERR_DATABASE_LOCKED
**Cause**: Database file is locked by another process
**Solution**:
- Close all app instances
- Remove lock files
- Restart application

#### ERR_INSUFFICIENT_STORAGE
**Cause**: Not enough disk space
**Solution**:
- Free up disk space
- Move database to larger drive
- Archive old data

#### ERR_CATEGORIZATION_FAILED
**Cause**: NLP service unavailable or failed
**Solution**:
- Check internet connection
- Use manual categorization
- Enable fallback categorization

## Data Recovery

### Recovering Lost Posts

**If posts disappear after update or crash**:

1. **Check Automatic Backups**
   - Go to Settings → Backups → View Automatic Backups
   - Restore from most recent backup before issue

2. **Database Recovery**
   ```bash
   # Check for database backup files
   ls ~/.red-note-organizer/backups/
   
   # Restore from backup
   cp ~/.red-note-organizer/backups/backup-YYYYMMDD.db ~/.red-note-organizer/data/red-note-organizer.db
   ```

3. **Re-import from Red Note**
   - If backups are unavailable
   - Re-run import for affected time periods
   - May lose custom categorizations and notes

### Recovering Custom Categories

**If custom categories are lost**:

1. **Check Category Backup**
   - Settings → Categories → Import Categories
   - Look for automatic category backups

2. **Recreate from Export**
   - If you have previous exports
   - Categories are included in JSON exports
   - Import categories from export file

## Advanced Troubleshooting

### Enable Debug Mode

1. **Start with Debug Logging**
   ```bash
   # Set environment variable
   export DEBUG=red-note-organizer:*
   
   # Start application
   ./red-note-organizer
   ```

2. **Check Log Files**
   ```bash
   # View recent logs
   tail -f ~/.red-note-organizer/logs/app.log
   
   # Search for specific errors
   grep -i error ~/.red-note-organizer/logs/app.log
   ```

### Database Console Access

For advanced users who need direct database access:

1. **Open Database Console**
   - Go to Settings → Advanced → Database Console
   - Or use SQLite command line:
   ```bash
   sqlite3 ~/.red-note-organizer/data/red-note-organizer.db
   ```

2. **Useful Diagnostic Queries**
   ```sql
   -- Check post counts by category
   SELECT c.name, COUNT(pc.post_id) as post_count
   FROM categories c
   LEFT JOIN post_categories pc ON c.id = pc.category_id
   GROUP BY c.id, c.name;
   
   -- Find posts without categories
   SELECT p.id, p.title
   FROM posts p
   LEFT JOIN post_categories pc ON p.id = pc.post_id
   WHERE pc.post_id IS NULL;
   
   -- Check database size and statistics
   SELECT 
     COUNT(*) as total_posts,
     MIN(save_date) as earliest_post,
     MAX(save_date) as latest_post
   FROM posts;
   ```

### Performance Profiling

1. **Enable Performance Monitoring**
   - Go to Settings → Advanced → Performance Monitoring
   - This logs timing information for operations

2. **Analyze Performance Logs**
   ```bash
   # Find slow operations
   grep "SLOW" ~/.red-note-organizer/logs/performance.log
   
   # Check memory usage patterns
   grep "MEMORY" ~/.red-note-organizer/logs/performance.log
   ```

### Reset to Factory Defaults

**Complete Reset (loses all data)**:

1. **Backup Important Data**
   - Export all posts
   - Backup custom categories
   - Save any custom settings

2. **Remove All Application Data**
   ```bash
   # Stop application first
   pkill red-note-organizer
   
   # Remove all data (CAUTION: This deletes everything)
   rm -rf ~/.red-note-organizer/
   ```

3. **Reinstall Application**
   - Download fresh copy
   - Install and configure from scratch
   - Re-import data as needed

---

## Getting Additional Help

### Log Collection for Support

When reporting issues, include:

1. **Application Logs**
   ```bash
   # Compress logs for sharing
   tar -czf red-note-organizer-logs.tar.gz ~/.red-note-organizer/logs/
   ```

2. **System Information**
   - Operating system and version
   - Available memory and disk space
   - Network configuration details

3. **Steps to Reproduce**
   - Exact steps that cause the issue
   - Expected vs. actual behavior
   - Screenshots if applicable

### Community Resources

- **User Forum**: Connect with other users
- **GitHub Issues**: Report bugs and request features
- **Documentation**: Check for updated guides
- **FAQ**: Common questions and solutions

### Professional Support

For enterprise users or complex issues:
- Priority support available
- Remote troubleshooting sessions
- Custom configuration assistance
- Data migration services

---

*This troubleshooting guide covers the most common issues. If your problem isn't listed here, please check the [User Guide](USER_GUIDE.md) or contact support with detailed information about your issue.*