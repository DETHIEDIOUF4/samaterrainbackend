import mongoose from 'mongoose';

const fieldSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String },
    type: { type: String, enum: ['5', '7', '11'], required: true }, // taille du terrain
    pricePerHour: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
    amenities: [{ type: String }], // vestiaires, parking, éclairage, etc.
  },
  { timestamps: true }
);

export default mongoose.model('Field', fieldSchema);

