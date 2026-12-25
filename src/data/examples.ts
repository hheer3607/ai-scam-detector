export interface SampleMessage {
  label: string;
  text: string;
}

export const SCAM_EXAMPLES: SampleMessage[] = [
  {
    label: 'Bank & OTP Scam',
    text: 'URGENT: Your bank account has been temporarily blocked due to suspicious activity. Verify your identity within 2 hours or your account will be permanently closed. Reply with the 6-digit OTP code sent to your phone or tap here: http://secure-bank-verify-alert.xyz/login',
  },
  {
    label: 'Parcel Delivery Fee',
    text: 'Courier Notice: Your package (#PK-88419) could not be delivered because of an incomplete address. Pay a $2.95 redelivery fee immediately at http://track-parcel-update.top/pay to avoid return to sender.',
  },
  {
    label: 'Fake Job & Registration Fee',
    text: 'Congratulations! You are selected for a Work-From-Home Online Job. Earn $150 to $300 daily just by liking videos on your phone. No experience needed! Pay a small $25 refundable registration fee on Telegram @HR_Global_Income to activate your account today.',
  },
  {
    label: 'Crypto Giveaway Scam',
    text: 'Official Elon Crypto Event 2026! Send 0.1 BTC or 500 USDT to our verified community wallet and receive DOUBLE back instantly! Limited slots left — claim your free bonus at http://double-crypto-bonus.cc',
  },
  {
    label: 'Lottery & Free Money',
    text: 'BIG WINNER! Your mobile number won $50,000 in the International Charity Lucky Draw! Contact our Claims Agent on WhatsApp +44 7700 900412 immediately with your full name, home address, and bank account details to release your free money.',
  },
];

export const SAFE_EXAMPLES: SampleMessage[] = [
  {
    label: 'Family Message',
    text: 'Hi! Just letting you know I reached home safely. Mom said dinner will be ready around 7:30 PM tonight. Call me when you are free.',
  },
  {
    label: 'University Notice',
    text: 'Reminder for all students: Tomorrow’s morning lecture in Room 204 has moved to 11:00 AM. Please bring your lab notebook and check the official university portal for updated slides.',
  },
  {
    label: 'Bank Safety Reminder',
    text: 'Security Reminder from your bank: Your one-time password is for your personal use only. Our staff will never call, text, or email you to ask for your OTP, PIN, or password. If you did not make a request, please call the number on the back of your card.',
  },
];

export const SCAM_CATEGORIES: Array<{ name: string; description: string }> = [
  { name: 'Bank Fraud', description: 'Fake account blocks, urgent KYC warnings, or impersonated bank staff.' },
  { name: 'OTP Scam', description: 'Tricks trying to steal your 4- or 6-digit verification codes or PINs.' },
  { name: 'Phishing Links', description: 'Lookalike or shortened web links designed to steal logins and passwords.' },
  { name: 'Crypto Scam', description: 'Guaranteed profits, fake wallet alerts, and double-your-money giveaways.' },
  { name: 'Fake Jobs', description: 'Easy daily-pay offers moved quickly to WhatsApp or Telegram.' },
  { name: 'Registration Fee', description: 'Requests to pay upfront for a job, visa, scholarship, or loan.' },
  { name: 'Parcel Delivery', description: 'Fake courier texts asking for small customs or redelivery fees.' },
  { name: 'Lottery & Prizes', description: 'Surprise lucky draw winnings asking for bank or personal details.' },
  { name: 'Free Money', description: 'Fake government relief grants, charity payouts, or inheritance emails.' },
];
