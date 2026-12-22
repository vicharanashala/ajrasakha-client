const express = require('express');
const router = express.Router();
const { requireJwtAuth } = require('~/server/middleware');
const { logger } = require('@librechat/data-schemas');

router.get('/:messageId', requireJwtAuth, async (req, res) => {
  const { messageId } = req.params;
    const REVIEW_SYSTEM_URL = process.env.VITE_AJRASAKHA_SERVER_URL;
    const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;
   if (!REVIEW_SYSTEM_URL) {
      console.error('$$$Missing VITE_AJRASAKHA_SERVER_URL in environment variables');
      return res.status(500).json({ message: 'Server configuration error, missing VITE_AJRASAKHA_SERVER_URL' });
    }

    if (!INTERNAL_API_KEY) {
      console.error('$$$Missing INTERNAL_API_KEY in environment variables');
      return res.status(500).json({ message: 'Server configuration error, missing INTERNAL_API_KEY' });
    }

  try {

    const axios = require('axios');
    console.log(`Fetching answer for message ID: ${messageId} from Review System API at ${REVIEW_SYSTEM_URL}`);
    const response = await axios.get(`${REVIEW_SYSTEM_URL}/answers/message/${messageId}`, {
      headers: {
        'Content-Type': 'application/json',
        'x-internal-api-key': INTERNAL_API_KEY
      }
    });

    const data = response.data;
    console.log('Fetched answer from Review System API:', data);

    // Self-healing: persist expert answer to MongoDB Message if available
    if (data && data.answer) {
      try {
        const { Message } = require('~/db/models');
        Message.updateMany(
          {
            $or: [{ messageId }, { parentMessageId: messageId }],
            'metadata.expertAnswer': { $exists: false },
          },
          {
            $set: {
              'metadata.expertAnswer': {
                question: data.question,
                answer: data.answer,
                metadata: data.metadata || {},
                answeredAt: new Date(),
              },
            },
          },
        ).catch((err) => {
          logger.warn('Failed to self-heal expert answer in Message:', err.message);
        });
      } catch (selfHealErr) {
        logger.warn('Error during expert answer self-healing:', selfHealErr.message);
      }
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching answer from Review System API:', error);
    if (error.response && error.response.status === 404) {
      return res.status(404).json({ message: 'No final answer found for this message ID.' });
    }
    logger.error('Error proxying to Review System API:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data
    });
    
    return res.status(500).json({ 
      message: 'Failed to fetch answer', 
      error: error.message,
      details: error.response?.data || 'No additional details provided by Review System'
    });
  }
});

module.exports = router;
