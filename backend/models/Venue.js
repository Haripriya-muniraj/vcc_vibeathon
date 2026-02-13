const mongoose = require("mongoose");

const venueSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  capacity: {
    type: Number,
    required: true
  },
  bookings: [
    {
      eventId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Event"
      },
      start: Date,
      end: Date
    }
  ]
});

module.exports = mongoose.model("Venue", venueSchema);
