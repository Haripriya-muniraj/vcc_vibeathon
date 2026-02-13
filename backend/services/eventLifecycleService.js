const Event = require("../models/Event");
const Venue = require("../models/Venue");
const Resource = require("../models/Resource");
const mongoose = require("mongoose");

/*
  START EVENT
*/
async function startEvent(eventId) {
  try {
    const event = await Event.findById(eventId);

    if (!event) {
      return { success: false, reason: "Event not found" };
    }

    if (event.status !== "APPROVED") {
      return { success: false, reason: "Only approved events can start" };
    }

    event.status = "RUNNING";
    await event.save();

    return { success: true, message: "Event started successfully" };

  } catch (error) {
    return { success: false, reason: error.message };
  }
}

/*
  COMPLETE EVENT + RELEASE RESOURCES
*/
async function completeEvent(eventId) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const event = await Event.findById(eventId).session(session);

    if (!event) {
      throw new Error("Event not found");
    }

    if (event.status !== "RUNNING") {
      throw new Error("Only running events can be completed");
    }

    // 1️⃣ Remove Venue Booking
    const venue = await Venue.findOne({ name: event.venueRequested }).session(session);

    if (venue) {
      venue.bookings = venue.bookings.filter(
        booking => booking.eventId.toString() !== event._id.toString()
      );

      await venue.save({ session });
    }

    // 2️⃣ Remove Resource Allocations
    for (let req of event.resourcesRequested) {
      const resource = await Resource.findById(req.resourceId).session(session);

      if (resource) {
        resource.allocated = resource.allocated.filter(
          allocation => allocation.eventId.toString() !== event._id.toString()
        );

        await resource.save({ session });
      }
    }

    // 3️⃣ Update Event Status
    event.status = "COMPLETED";
    await event.save({ session });

    await session.commitTransaction();
    session.endSession();

    return { success: true, message: "Event completed & resources released" };

  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    return { success: false, reason: error.message };
  }
}

module.exports = {
  startEvent,
  completeEvent
};
