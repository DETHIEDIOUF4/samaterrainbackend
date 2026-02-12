import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    field: { type: mongoose.Schema.Types.ObjectId, ref: 'Field', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    customerName: { type: String },
    customerEmail: { type: String },
    customerPhone: { type: String },
    customerAddress: { type: String },
    date: { type: Date, required: true },
    startTime: { type: String, required: true }, // ex: "18:00"
    endTime: { type: String, required: true }, // ex: "19:30"
    totalPrice: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled'],
      default: 'confirmed',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'partial', 'cancelled'],
      default: 'pending',
    },
    paymentMethod: { type: String, enum: ['wave', 'orange_money', 'cash', 'admin'] },
    paidAmount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Empêcher les doublons exacts sur le même terrain / créneau
reservationSchema.index({ field: 1, date: 1, startTime: 1, endTime: 1 }, { unique: true });

export default mongoose.model('Reservation', reservationSchema);

