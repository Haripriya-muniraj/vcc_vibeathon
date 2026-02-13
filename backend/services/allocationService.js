const Event = require("../models/Event");
const Venue = require("../models/Venue");
const Resource = require("../models/Resource");
const mongoose = require("mongoose");

/*
  Utility Function:
  Check if two time ranges overlap
*/
function isTimeOverlapping(start1, end1, start2, end2) {
  return start1 < end2 && end1 > start2;
}

/*
  Check venue availability
*/
function checkVenueAvailability(venue, start, end) {
  const conflictBooking = venue.bookings.find(booking =>
    isTimeOverlapping(start, end, booking.start, booking.end)
  );

  if (conflictBooking) {
    return {
      available: false,
      reason: `Venue already booked by Event ID ${conflictBooking.eventId}`
    };
  }

  return { available: true };
}

/*
  Calculate allocated quantity of resource during overlapping time
*/
function getAllocatedQuantity(resource, start, end) {
  let used = 0;

  resource.allocated.forEach(allocation => {
    if (isTimeOverlapping(start, end, allocation.start, allocation.end)) {
      used += allocation.quantity;
    }
  });

  return used;
}

/*
  MAIN ALLOCATION FUNCTION
*/
async function allocateEvent(eventId) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 1️⃣ Fetch Event
    const event = await Event.findById(eventId)
      .populate("resourcesRequested.resourceId")
      .session(session);

    if (!event) {
      throw new Error("Event not found");
    }

    // 2️⃣ Fetch Venue
    const venue = await Venue.findOne({ name: event.venueRequested }).session(session);

    if (!venue) {
      throw new Error("Requested venue not found");
    }

    const start = event.schedule.start;
    const end = event.schedule.end;

    // 3️⃣ Check Venue Availability
    const venueCheck = checkVenueAvailability(venue, start, end);

    if (!venueCheck.available) {
      await session.abortTransaction();
      session.endSession();
      return {
        success: false,
        reason: venueCheck.reason
      };
    }

    // 4️⃣ Check Venue Capacity
    if (event.participants > venue.capacity) {
      await session.abortTransaction();
      session.endSession();
      return {
        success: false,
        reason: `Venue capacity exceeded. Max allowed: ${venue.capacity}`
      };
    }

    // 5️⃣ Check Each Resource
    for (let req of event.resourcesRequested) {
      const resource = req.resourceId;

      if (!resource) {
        await session.abortTransaction();
        session.endSession();
        return {
          success: false,
          reason: "Invalid resource requested"
        };
      }

      const used = getAllocatedQuantity(resource, start, end);
      const available = resource.totalQuantity - used;

      if (req.quantity > available) {
        await session.abortTransaction();
        session.endSession();
        return {
          success: false,
          reason: `${resource.name} insufficient. Available: ${available}`
        };
      }
    }

    // ✅ 6️⃣ Allocate Venue
    venue.bookings.push({
      eventId: event._id,
      start,
      end
    });

    await venue.save({ session });

    // ✅ 7️⃣ Allocate Resources
    for (let req of event.resourcesRequested) {
      const resource = await Resource.findById(req.resourceId._id).session(session);

      resource.allocated.push({
        eventId: event._id,
        quantity: req.quantity,
        start,
        end
      });

      await resource.save({ session });
    }

    // ✅ 8️⃣ Update Event Status
    event.status = "APPROVED";
    await event.save({ session });

    await session.commitTransaction();
    session.endSession();

    return {
      success: true,
      message: "Event successfully allocated"
    };

  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    return {
      success: false,
      reason: error.message
    };
  }
}

module.exports = {
  allocateEvent
};
