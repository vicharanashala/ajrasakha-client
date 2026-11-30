const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    conversationId: {
      type: String,
      index: true,
    },
    originalQuestion: {
      type: String,
    },
    messageId: {
      type: String,
    },
    message: {
      type: String,
    },

    type: {
      type: String,
    },

    isVisited: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model('Notification', notificationSchema);
