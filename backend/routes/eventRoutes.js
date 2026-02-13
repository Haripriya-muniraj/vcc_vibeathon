const express = require("express");
const router = express.Router();

const Venue = require("../models/Venue");
const Resource = require("../models/Resource");
const Event = require("../models/Event");

const authorizeRoles = require("../middleware/roleMiddleware");
const { allocateEvent } = require("../services/allocationService");
const { startEvent, completeEvent } = require("../services/eventLifecycleService");


/*
  FINAL APPROVAL (Institutional Head)
*/
router.put(
  "/final-approve/:id",
  authorizeRoles("INSTITUTIONAL_HEAD"),
  async (req, res) => {
    try {
      const event = await Event.findById(req.params.id);

      if (!event) {
        return res.status(404).json({ message: "Event not found" });
      }

      if (event.status !== "PENDING_HEAD") {
        return res.status(400).json({ message: "Event not ready for final approval" });
      }

      const result = await allocateEvent(event._id);

      if (!result.success) {
        return res.status(400).json({
          message: "Allocation Failed",
          reason: result.reason
        });
      }

      res.json({ message: "Event Approved & Allocated Successfully" });

    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);


/*
  START EVENT (Coordinator Only)
*/
router.put(
  "/start/:id",
  authorizeRoles("EVENT_COORDINATOR"),
  async (req, res) => {
    const result = await startEvent(req.params.id);

    if (!result.success) {
      return res.status(400).json({ message: result.reason });
    }

    res.json({ message: result.message });
  }
);


/*
  COMPLETE EVENT (Coordinator Only)
*/
router.put(
  "/complete/:id",
  authorizeRoles("EVENT_COORDINATOR"),
  async (req, res) => {
    const result = await completeEvent(req.params.id);

    if (!result.success) {
      return res.status(400).json({ message: result.reason });
    }

    res.json({ message: result.message });
  }
);


/*
  CREATE SAMPLE VENUE (Admin Only)
*/
router.post(
  "/create-venue",
  authorizeRoles("ADMIN_ITC"),
  async (req, res) => {
    const venue = new Venue({
      name: "Main Auditorium",
      capacity: 200,
      bookings: []
    });

    await venue.save();
    res.json({ message: "Sample venue created", venue });
  }
);


/*
  CREATE SAMPLE RESOURCE (Admin Only)
*/
router.post(
  "/create-resource",
  authorizeRoles("ADMIN_ITC"),
  async (req, res) => {
    const resource = new Resource({
      name: "Microphone",
      totalQuantity: 10,
      allocated: []
    });

    await resource.save();
    res.json({ message: "Sample resource created", resource });
  }
);


/*
  CREATE SAMPLE EVENT (Coordinator Only)
*/
router.post(
  "/create-event",
  authorizeRoles("EVENT_COORDINATOR"),
  async (req, res) => {

    const resource = await Resource.findOne({ name: "Microphone" });

    if (!resource) {
      return res.status(400).json({ message: "Create resource first" });
    }

    const event = new Event({
      title: "Tech Fest",
      department: "CSE",
      schedule: {
        start: new Date("2026-02-20T10:00:00"),
        end: new Date("2026-02-20T12:00:00")
      },
      participants: 100,
      venueRequested: "Main Auditorium",
      resourcesRequested: [
        {
          resourceId: resource._id,
          quantity: 3
        }
      ],
      status: "PENDING_HOD"
    });

    await event.save();
    res.json({ message: "Sample event created", event });
  }
);


/*
  VIEW ALL EVENTS (Dean / Head)
*/
router.get(
  "/all",
  authorizeRoles("DEAN", "INSTITUTIONAL_HEAD"),
  async (req, res) => {
    const events = await Event.find()
      .populate("resourcesRequested.resourceId")
      .populate("coordinator");

    res.json(events);
  }
);


/*
  VIEW MY EVENTS (Coordinator)
*/
router.get(
  "/my-events",
  authorizeRoles("EVENT_COORDINATOR"),
  async (req, res) => {
    const events = await Event.find();
    res.json(events);
  }
);


/*
  VIEW VENUES
*/
router.get(
  "/venues",
  authorizeRoles("ADMIN_ITC", "INSTITUTIONAL_HEAD", "DEAN"),
  async (req, res) => {
    const venues = await Venue.find().populate("bookings.eventId");
    res.json(venues);
  }
);


/*
  VIEW RESOURCES
*/
router.get(
  "/resources",
  authorizeRoles("ADMIN_ITC", "INSTITUTIONAL_HEAD"),
  async (req, res) => {
    const resources = await Resource.find().populate("allocated.eventId");
    res.json(resources);
  }
);


/*
  DASHBOARD SUMMARY
*/
router.get(
  "/dashboard-summary",
  authorizeRoles("INSTITUTIONAL_HEAD"),
  async (req, res) => {

    const totalEvents = await Event.countDocuments();
    const approved = await Event.countDocuments({ status: "APPROVED" });
    const pending = await Event.countDocuments({
      status: { $in: ["PENDING_HOD", "PENDING_DEAN", "PENDING_HEAD"] }
    });
    const completed = await Event.countDocuments({ status: "COMPLETED" });

    res.json({
      totalEvents,
      approved,
      pending,
      completed
    });
  }
);

module.exports = router;
