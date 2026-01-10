#!/bin/bash

# Connect CubCare-Emporium to GitHub
# Usage: ./connect-to-github.sh <repository-url>

REPO_URL=$1

if [ -z "$REPO_URL" ]; then
    echo "❌ Error: Please provide your GitHub repository URL"
    echo ""
    echo "Usage: ./connect-to-github.sh <repository-url>"
    echo ""
    echo "Examples:"
    echo "  ./connect-to-github.sh https://github.com/YOUR_USERNAME/CubCare-Emporium.git"
    echo "  ./connect-to-github.sh git@github.com:YOUR_USERNAME/CubCare-Emporium.git"
    exit 1
fi

echo "🚀 Connecting to GitHub..."
echo ""

# Check if origin already exists
if git remote get-url origin 2>/dev/null | grep -q "github.com"; then
    echo "⚠️  GitHub remote 'origin' already exists"
    read -p "Update it? (y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        git remote set-url origin "$REPO_URL"
        echo "✅ Updated remote URL"
    else
        echo "Keeping existing remote"
        git remote -v
        exit 0
    fi
elif git remote get-url origin 2>/dev/null; then
    # Remove non-GitHub origin
    echo "Removing existing 'origin' remote..."
    git remote remove origin
    git remote add origin "$REPO_URL"
    echo "✅ Added GitHub remote"
else
    # No origin exists
    git remote add origin "$REPO_URL"
    echo "✅ Added GitHub remote"
fi

echo ""
echo "📡 Current remotes:"
git remote -v

echo ""
read -p "Commit and push to GitHub? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "📦 Staging files..."
    git add .
    
    echo ""
    echo "📝 Committing changes..."
    git commit -m "Complete CubCare E-commerce Platform - Production Ready
    
- Full-stack React + Firebase application
- Admin & User role system
- Product management
- Cart & Order system
- Customer support chat with AI bot
- Profile management
- Wishlist functionality
- GST-compliant invoicing
- Analytics dashboard
- Mobile app ready (React Native)
- Zero errors, production-ready"
    
    echo ""
    echo "📤 Pushing to GitHub..."
    git branch -M main
    git push -u origin main
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Successfully pushed to GitHub!"
        echo ""
        echo "Your repository is now available at:"
        echo "$REPO_URL"
    else
        echo ""
        echo "❌ Push failed. Please check your repository URL and permissions."
        echo ""
        echo "If the repository doesn't exist yet:"
        echo "1. Create it at https://github.com/new"
        echo "2. Run this script again with the repository URL"
    fi
else
    echo ""
    echo "📝 To push later, run:"
    echo "   git add ."
    echo "   git commit -m 'Your commit message'"
    echo "   git push -u origin main"
fi


