const nodemailer = require('nodemailer');

const config = require('../config/env');

async function sendPasswordResetEmail(email, token) {
  if (!config.emailConfigured) {
    const error = new Error('Password recovery email is not configured.');
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    ...(config.smtpUser && config.smtpPassword
      ? { auth: { user: config.smtpUser, pass: config.smtpPassword } }
      : {}),
  });

  await transporter.sendMail({
    from: config.emailFrom,
    to: email,
    subject: 'Reset your GymPilot password',
    text: [
      'We received a request to reset your GymPilot password.',
      '',
      `Your one-time reset code is: ${token}`,
      'This code expires in 15 minutes. If you did not request this, you can ignore this email.',
    ].join('\n'),
  });
}

module.exports = { sendPasswordResetEmail };
