import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

const Counter =
  mongoose.models.Counter || mongoose.model('Counter', counterSchema);

export async function nextSequence(key, prefix = '', startAt = 1000, session = null) {
  const updated = await Counter.findOneAndUpdate(
    { _id: key },
    [
      {
        $set: {
          seq: {
            $add: [{ $ifNull: ['$seq', startAt] }, 1],
          },
        },
      },
    ],
    {
      upsert: true,
      new: true,
      session,
      updatePipeline: true,
    }
  );
  return prefix ? `${prefix}-${updated.seq}` : String(updated.seq);
}
