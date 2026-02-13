// models/Event.js
const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema({
  title: String,

  coordinator: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User" 
  },

  department: String,

  schedule: {
    start: Date,
    end: Date
  },

  participants: Number,

  venueRequested: String,

  resourcesRequested: [
    {
      resourceId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Resource" 
      },
      quantity: Number
    }
  ],

  status: {
    type: String,
    enum: [
      "PENDING_HOD",
      "PENDING_DEAN",
      "PENDING_HEAD",
      "APPROVED",
      "REJECTED",
      "RUNNING",
      "COMPLETED"
    ],
    default: "PENDING_HOD"
  },

  rejectionReason: {
    type: String
  }

}); // ✅ THIS WAS MISSING

module.exports = mongoose.model("Event", eventSchema);
