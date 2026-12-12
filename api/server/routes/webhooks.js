const express = require('express');
const webpush = require('web-push');
const { Message, User } = require('~/db/models');
const Notification = require('~/db/notification');
const { logger } = require('@librechat/data-schemas');
const { ObjectId } = require('mongodb');

const router = express.Router();

let vapidKeysSet = false;

// Global to store the result of the last push for debugging without VM access
let lastPushResult = {
  timestamp: null,
  userId: null,
  endpoint: null,
  statusCode: null,
  error: null,
};

router.get('/debug-last', (req, res) => {
  res.status(200).json(lastPushResult);
});

// Middleware to configure Web-Push keys on the first request if they change or just once
function configureWebPush() {
  if (vapidKeysSet) return true;

  const publicVapidKey = process.env.VAPID_PUBLIC_KEY;
  const privateVapidKey = process.env.VAPID_PRIVATE_KEY;
  const vapidEmail = process.env.VAPID_EMAIL || 'mailto:admin@example.com';

  if (!publicVapidKey || !privateVapidKey) {
    logger.warn('VAPID keys are disabled or missing from .env! Push notifications will fail.');
    return false;
  }

  webpush.setVapidDetails(vapidEmail, publicVapidKey, privateVapidKey);
  vapidKeysSet = true;
  return true;
}

router.post('/notifications', async (req, res) => {
  try {
    const internalApiKey = req.headers['x-internal-api-key'];
    const expectedApiKey = process.env.WEB_WEBHOOK_API_KEY;

    // 🔐 Auth check
    if (!expectedApiKey || internalApiKey !== expectedApiKey) {
      console.log('[DEBUG-AUTH]', {
        expectedApiKey,
        internalApiKey,
        match: internalApiKey === expectedApiKey,
      });
      return res.status(403).json({ message: 'Forbidden: Invalid API key' });
    }

    let { messageId, question, originalQuestion, customMessage, userId, type, threadId, answer, metadata } = req.body;
    let resolvedMessage = null;

    // Resolve userId from messageId or threadId (threadId = conversationId in messages collection)
    if (messageId) {
      resolvedMessage = await Message.findOne({ messageId }).lean();
      if (!resolvedMessage || !resolvedMessage.user) {
        return res.status(404).json({ message: 'Message not found or missing user', messageId });
      }
      userId = resolvedMessage.user;
    } else if (threadId) {
      resolvedMessage = await Message.findOne({ conversationId: threadId }).lean();
      if (!resolvedMessage || !resolvedMessage.user) {
        return res.status(404).json({ message: 'No message found for threadId', threadId });
      }
      userId = resolvedMessage.user;
    } else if (!userId) {
      return res.status(400).json({ message: 'Missing messageId, threadId, or userId' });
    }

    const conversationId = resolvedMessage?.conversationId || threadId || null;

    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({
        message: 'User not found',
        userId,
      });
    }

    const displayQuestion = originalQuestion || question;

    // 📝 Persist expert answer to Message in MongoDB if this is a question answer
    if (type !== 'CUSTOM' && messageId) {
      try {
        let expertAnswerData = null;
        if (answer) {
          expertAnswerData = {
            question: displayQuestion,
            answer,
            metadata: metadata || {},
            answeredAt: new Date(),
          };
        } else {
          const REVIEW_SYSTEM_URL = process.env.VITE_AJRASAKHA_SERVER_URL || process.env.REVIEW_SYSTEM_URL;
          const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;
          if (REVIEW_SYSTEM_URL && INTERNAL_API_KEY) {
            const axios = require('axios');
            const cleanUrl = REVIEW_SYSTEM_URL.replace(/\/$/, '');
            const answerRes = await axios.get(`${cleanUrl}/answers/message/${messageId}`, {
              headers: {
                'Content-Type': 'application/json',
                'x-internal-api-key': INTERNAL_API_KEY,
              },
              timeout: 5000,
            });
            if (answerRes.data && answerRes.data.answer) {
              expertAnswerData = {
                question: answerRes.data.question || displayQuestion,
                answer: answerRes.data.answer,
                metadata: answerRes.data.metadata || {},
                answeredAt: new Date(),
              };
            }
          }
        }

        if (expertAnswerData) {
          await Message.updateMany(
            { $or: [{ messageId }, { parentMessageId: messageId }] },
            { $set: { 'metadata.expertAnswer': expertAnswerData } },
          );
          logger.info(`Updated Message ${messageId} with expert answer in MongoDB`);
        }
      } catch (answerSyncErr) {
        logger.warn('Failed to sync expert answer to Message in MongoDB:', answerSyncErr.message);
      }
    }

    // 🔔 Create in-app notification
    try {
      const notificationPayload =
        type === 'CUSTOM'
          ? {
              userId,
              conversationId,
              messageId,
              message: customMessage,
              type,
            }
          : {
              userId,
              conversationId,
              messageId,
              originalQuestion: displayQuestion,
            };

      await Notification.create(notificationPayload);
    } catch (error) {
      logger.error('Failed to create in-app notification', {
        userId,
        type,
        error,
      });
    }

    if (!user.pushSubscriptions || user.pushSubscriptions.length === 0) {
      return res.status(200).json({
        message: 'No push subscriptions; in-app notification created',
        successCount: 0,
        failureCount: 0,
        total: 0,
      });
    }

    if (!configureWebPush()) {
      return res.status(500).json({
        message: 'Web push not configured (VAPID issue)',
      });
    }

    let successCount = 0;
    let failureCount = 0;

    // 🚀 Send push notifications
    for (const sub of user.pushSubscriptions) {
      try {
        let clientDomain = process.env.DOMAIN_CLIENT || 'https://chat.annam.ai';
        if (clientDomain.endsWith('/')) {
          clientDomain = clientDomain.slice(0, -1);
        }

        let targetUrl = clientDomain;
        if (conversationId && messageId && type !== 'CUSTOM') {
          targetUrl = `${clientDomain}/c/${conversationId}#${messageId}`;
        }

        const payload = JSON.stringify({
          title: 'Your answer is ready!',
          body: `Your question "${displayQuestion}" was recently answered.`,
          icon: '/assets/annam-logo.png',
          url: targetUrl,
        });

        logger.info(
          `[PUSH-DEBUG] Attempting send to endpoint (last 15 chars): ${sub.endpoint.slice(-15)}`,
        );
        const pushResponse = await webpush.sendNotification(sub, payload);

        lastPushResult = {
          timestamp: new Date().toISOString(),
          userId,
          endpoint: sub.endpoint.slice(-15),
          statusCode: pushResponse.statusCode,
          error: null,
        };

        logger.info('Push sent successfully', {
          statusCode: pushResponse.statusCode,
          endpoint: sub.endpoint.slice(-15),
        });
        successCount++;
      } catch (err) {
        lastPushResult = {
          timestamp: new Date().toISOString(),
          userId,
          endpoint: sub.endpoint ? sub.endpoint.slice(-15) : 'unknown',
          statusCode: err.statusCode || 500,
          error: err.message,
        };
        failureCount++;

        if (err.statusCode === 410 || err.statusCode === 404) {
          await User.findByIdAndUpdate(userId, {
            $pull: { pushSubscriptions: { endpoint: sub.endpoint } },
          });
          logger.info(`Removed expired subscription`);
        } else {
          logger.error('Push send error', err);
        }
      }
    }

    // ✅ Final response AFTER processing
    return res.status(200).json({
      message: 'Push processing completed',
      successCount,
      failureCount,
      total: user.pushSubscriptions.length,
    });
  } catch (err) {
    logger.error('Webhook error:', err);

    return res.status(500).json({
      message: 'Server error',
      error: err.message,
    });
  }
});

module.exports = router;
