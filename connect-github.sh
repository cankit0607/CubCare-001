#!/bin/bash

# Script to connect CubCare-Emporium to GitHub

echo "🚀 GitHub Repository Connection Setup"
echo "======================================"
echo ""

# Check if GitHub remote already exists
if git remote get-url origin 2>/dev/null | grep -q "github.com"; then
    echo "✅ GitHub remote 'origin' already exists:"
    git remote -v | grep origin
    echo ""
    read -p "Do you want to update it? (y/n): " update_remote
    if [ "$update_remote" != "y" ]; then
        echo "Keeping existing remote."
        exit 0
    fi
fi

# Get GitHub repository URL
echo "Enter your GitHub repository URL:"
echo "Examples:"
echo "  - HTTPS: https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git"
echo "  - SSH:   git@github.com:YOUR_USERNAME/YOUR_REPO_NAME.git"
echo ""
read -p "Repository URL: " repo_url

if [ -z "$repo_url" ]; then
    echo "❌ Error: Repository URL cannot be empty"
    exit 1
fi

# Remove existing origin if it exists (but not the gitsafe-backup)
if git remote get-url origin 2>/dev/null; then
    echo ""
    echo "⚠️  Existing 'origin' remote found. Removing it..."
    git remote remove origin
fi

# Add GitHub remote
echo ""
echo "📡 Adding GitHub remote as 'origin'..."
git remote add origin "$repo_url"

# Verify
echo ""
echo "✅ Remote added successfully!"
echo ""
echo "Current remotes:"
git remote -v

# Ask if user wants to commit and push
echo ""
read -p "Do you want to commit current changes and push to GitHub? (y/n): " push_now

if [ "$push_now" = "y" ]; then
    echo ""
    echo "📦 Committing changes..."
    git add .
    git commit -m "Initial commit: Complete CubCare E-commerce Platform - Production Ready"
    
    echo ""
    echo "📤 Pushing to GitHub..."
    git branch -M main
    git push -u origin main
    
    echo ""
    echo "✅ Successfully pushed to GitHub!"
else
    echo ""
    echo "📝 To push later, run:"
    echo "   git add ."
    echo "   git commit -m 'Your commit message'"
    echo "   git push -u origin main"
fi

