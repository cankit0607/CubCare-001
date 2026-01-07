# AI Bot Setup Guide

## 🔑 Setup Steps

### 1. Install Dependencies
```bash
cd functions
npm install
```

### 2. Set OpenAI API Key

**Option A: Environment Variable (Recommended)**
```bash
export OPENAI_API_KEY="your_openai_api_key_here"
```

**Option B: Firebase Config**
```bash
firebase functions:config:set openai.api_key="your_key_here"
```

### 3. Deploy Cloud Functions
```bash
cd functions
npm run build
firebase deploy --only functions
```

### 4. Verify Deployment
- Check Firebase Console → Functions
- Functions should show: `aiBotAutoReply` and `notifyAdminOnNewMessage`

## 🧪 Testing

1. **Test Bot Reply:**
   - User sends a message
   - Wait 60 seconds (don't reply as admin)
   - Bot should auto-reply

2. **Test Admin Override:**
   - User sends a message
   - Admin replies within 60 seconds
   - Bot should NOT reply

3. **Test Admin Controls:**
   - Go to `/admin/chat`
   - Toggle "AI Bot" ON/OFF
   - Click "Take Over" on a chat
   - Bot should be disabled for that chat

## 📝 Configuration

Bot configuration is stored in Firestore:
- Collection: `botConfig`
- Document: `global`

Default settings:
- `enabled`: true
- `maxRepliesPerChat`: 3
- `confidenceThreshold`: 0.5
- `adminInactivitySeconds`: 60

## ⚠️ Important Notes

1. **OpenAI API Key**: Required for bot to function
2. **Costs**: GPT-4o-mini is cost-effective but still incurs API charges
3. **Rate Limits**: OpenAI has rate limits - monitor usage
4. **Error Handling**: Bot gracefully falls back if API fails

## 🐛 Troubleshooting

**Bot not replying?**
- Check OpenAI API key is set
- Check Cloud Functions logs
- Verify `botConfig/global.enabled` is true
- Check if chat has `botDisabled: true`

**Functions not deploying?**
- Ensure `npm run build` succeeds
- Check Firebase CLI is logged in
- Verify project has Functions enabled
