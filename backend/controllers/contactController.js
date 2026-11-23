const ContactMessage = require("../models/ContactMessage");
const User = require("../models/User");
const createNotification = require("../utils/createNotification");
const { sendEmail } = require("../services/emailService");

const validName = /^[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[ '-][A-Za-zÀ-ÖØ-öø-ÿ]+)*$/;
const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

const escapeHtml = (value = "") => String(value)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#039;");

const validate = ({ name, email, subject, message }) => {
  const errors = {};
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanSubject = String(subject || "").trim();
  const cleanMessage = String(message || "").trim();
  if (!cleanName) errors.name = "Please enter your name.";
  else if (cleanName.length < 2) errors.name = "Name must be at least 2 characters.";
  else if (cleanName.length > 60) errors.name = "Name must be 60 characters or less.";
  else if (!validName.test(cleanName)) errors.name = "Please enter a valid name using letters, spaces, apostrophes or hyphens.";
  if (!cleanEmail) errors.email = "Please enter your email address.";
  else if (!validEmail.test(cleanEmail)) errors.email = "Please enter a valid email address.";
  if (!cleanSubject) errors.subject = "Please enter a subject.";
  else if (cleanSubject.length < 3) errors.subject = "Subject must be at least 3 characters.";
  else if (cleanSubject.length > 120) errors.subject = "Subject must be 120 characters or less.";
  if (!cleanMessage) errors.message = "Please enter your message.";
  else if (cleanMessage.length < 10) errors.message = "Message must be at least 10 characters.";
  else if (cleanMessage.length > 1000) errors.message = "Message must be 1000 characters or less.";
  return { errors, cleanName, cleanEmail, cleanSubject, cleanMessage };
};

const createContactMessage = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Please sign in with a guest account to contact the hotel." });
    if (req.user.role !== "guest") return res.status(403).json({ success: false, message: "Only guest accounts can submit contact enquiries." });

    const submitted = req.body || {};
    const { errors, cleanSubject, cleanMessage } = validate({
      name: req.user.name,
      email: req.user.email,
      subject: submitted.subject,
      message: submitted.message,
    });
    const cleanName = String(req.user.name || "").trim();
    const cleanEmail = String(req.user.email || "").trim().toLowerCase();
    if (Object.keys(errors).length) return res.status(400).json({ success: false, errors });

    const recentDuplicate = await ContactMessage.findOne({
      user: req.user._id,
      subject: cleanSubject,
      message: cleanMessage,
      createdAt: { $gte: new Date(Date.now() - 60 * 1000) }
    }).lean();

    if (recentDuplicate) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        message: "We already have your message and will reply soon.",
        contactMessage: { id: recentDuplicate._id }
      });
    }

    const contactMessage = await ContactMessage.create({
      user: req.user._id,
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage
    });

    
    
    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    await Promise.all(admins.map((admin) => createNotification({
      user: admin._id,
      title: "New Contact Message",
      message: `${cleanName} sent a new message: ${cleanSubject}`,
      type: "system",
      relatedId: contactMessage._id
    })));

    const receiver = process.env.CONTACT_RECEIVER_EMAIL || process.env.EMAIL_USER;
    let emailWarning = null;
    if (receiver) {
      const emailResult = await sendEmail({
        to: receiver,
        subject: `The Grandelle Contact: ${cleanSubject}`,
        text: `New contact message\n\nName: ${cleanName}\nEmail: ${cleanEmail}\nSubject: ${cleanSubject}\n\n${cleanMessage}`,
        html: `<h2>New The Grandelle contact message</h2><p><b>Name:</b> ${escapeHtml(cleanName)}</p><p><b>Email:</b> ${escapeHtml(cleanEmail)}</p><p><b>Subject:</b> ${escapeHtml(cleanSubject)}</p><p>${escapeHtml(cleanMessage).replace(/\n/g, "<br>")}</p>`
      });
      if (!emailResult.success) emailWarning = emailResult.message;
    }

    return res.status(201).json({
      success: true,
      message: "Thanks — your message has been received.",
      contactMessage: { id: contactMessage._id },
      emailWarning
    });
  } catch (error) {
    console.error("Contact message error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to send your message. Please try again." });
  }
};


const getMyContactMessages = async (req, res) => {
  try {
    const messages = await ContactMessage.find({
      $or: [
        { user: req.user._id },
        { user: null, email: String(req.user.email || "").trim().toLowerCase() },
      ],
    })
      .populate("replies.repliedBy", "name role")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, messages, count: messages.length });
  } catch (error) {
    console.error("Get guest contact messages error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load your contact conversations." });
  }
};

const getContactMessages = async (req, res) => {
  try {
    const messages = await ContactMessage.find()
      .populate("replies.repliedBy", "name email")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, messages, count: messages.length, unreadCount: messages.filter(m => !m.isRead).length });
  } catch (error) {
    console.error("Get contact messages error:", error.message);
    res.status(500).json({ success: false, message: "Failed to load contact messages." });
  }
};

const markContactMessageRead = async (req, res) => {
  try {
    const message = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { isRead: true, readAt: new Date() },
      { new: true }
    ).populate("replies.repliedBy", "name email");
    if (!message) return res.status(404).json({ success: false, message: "Message not found." });
    res.json({ success: true, message });
  } catch (error) {
    res.status(400).json({ success: false, message: "Invalid message ID." });
  }
};

const deleteContactMessage = async (req, res) => {
  try {
    const message = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!message) return res.status(404).json({ success: false, message: "Message not found." });
    res.json({ success: true, message: "Contact message deleted." });
  } catch (error) {
    res.status(400).json({ success: false, message: "Invalid message ID." });
  }
};

const replyToContactMessage = async (req, res) => {
  try {
    const reply = String(req.body?.reply || "").trim();
    if (!reply) return res.status(400).json({ success: false, message: "Reply message is required." });
    if (reply.length > 2000) return res.status(400).json({ success: false, message: "Reply must be 2000 characters or less." });

    const contactMessage = await ContactMessage.findById(req.params.id);
    if (!contactMessage) return res.status(404).json({ success: false, message: "Message not found." });

    const replyEntry = {
      message: reply,
      repliedBy: req.user?._id || null,
      repliedAt: new Date()
    };
    contactMessage.replies.push(replyEntry);
    contactMessage.isReplied = true;
    contactMessage.lastRepliedAt = replyEntry.repliedAt;
    contactMessage.isRead = true;
    contactMessage.readAt = contactMessage.readAt || new Date();
    await contactMessage.save();

    const emailResult = await sendEmail({
      to: contactMessage.email,
      subject: `Re: ${contactMessage.subject}`,
      text: `Hello ${contactMessage.name},\n\n${reply}\n\n---\nYour original message:\n${contactMessage.message}\n\nThe Grandelle Hotel Management`,
      html: `<p>Hello ${escapeHtml(contactMessage.name)},</p><p>${escapeHtml(reply).replace(/\n/g, "<br>")}</p><hr><p><b>Your original message:</b></p><p>${escapeHtml(contactMessage.message).replace(/\n/g, "<br>")}</p><p>The Grandelle Hotel Management</p>`
    });

    
    
    let guest = null;
    if (contactMessage.user) {
      guest = await User.findById(contactMessage.user).select("_id role").lean();
    }
    if (!guest) {
      guest = await User.findOne({ email: contactMessage.email, role: "guest", isActive: true })
        .select("_id role")
        .lean();
    }
    if (guest) {
      await createNotification({
        user: guest._id,
        title: "Admin replied to your message",
        message: `Reply from The Grandelle regarding "${contactMessage.subject}": ${reply}`,
        type: "system",
        relatedId: contactMessage._id
      });
    }

    const updated = await ContactMessage.findById(contactMessage._id)
      .populate("replies.repliedBy", "name email");

    return res.json({
      success: true,
      message: emailResult.success ? "Reply saved and emailed to the guest." : "Reply saved, but the email could not be sent.",
      emailSent: emailResult.success,
      emailError: emailResult.success ? null : emailResult.message,
      contactMessage: updated
    });
  } catch (error) {
    console.error("Contact reply error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to send the reply." });
  }
};

module.exports = {
  createContactMessage,
  getContactMessages,
  getMyContactMessages,
  markContactMessageRead,
  deleteContactMessage,
  replyToContactMessage
};
