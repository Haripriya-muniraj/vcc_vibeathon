const mongoose = require("mongoose");

const resourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  totalQuantity: {
    type: Number,
    required: true
  },
  allocated: [
    {
      eventId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Event"
      },
      quantity: Number,
      start: Date,
      end: Date
    }
  ]
});

module.exports = mongoose.model("Resource", resourceSchema);
