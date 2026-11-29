import { ObjectId } from 'mongodb';

// Test double only: the application always uses MongoDB.
export function memoryDatabase() {
  const collections = new Map();
  const equal = (a, b) => a?.toString() === b?.toString();
  const matches = (record, query) =>
    Object.entries(query).every(([key, value]) => {
      if (key === '$or')
        return value.some((condition) => matches(record, condition));
      if (value?.$gt) return record[key] > value.$gt;
      if (value?.$in)
        return value.$in.some((item) =>
          Array.isArray(record[key])
            ? record[key].some((entry) => equal(entry, item))
            : equal(record[key], item),
        );
      return Array.isArray(record[key])
        ? record[key].some((item) => equal(item, value))
        : equal(record[key], value);
    });
  return {
    collection(name) {
      if (!collections.has(name)) collections.set(name, []);
      const records = collections.get(name);
      return {
        async createIndex() {},
        async insertOne(record) {
          record._id ||= new ObjectId();
          if (
            records.some(
              (item) =>
                equal(item._id, record._id) ||
                (name === 'accounts' && item.email === record.email),
            )
          ) {
            throw Object.assign(new Error('Duplicate'), { code: 11000 });
          }
          records.push({ ...record });
          return { insertedId: record._id };
        },
        async findOne(query) {
          return records.find((record) => matches(record, query)) || null;
        },
        find(query) {
          let selected = records.filter((record) => matches(record, query));
          return {
            sort(order) {
              const [key, direction] = Object.entries(order)[0];
              selected.sort(
                (a, b) =>
                  (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * direction,
              );
              return this;
            },
            limit(count) {
              selected = selected.slice(0, count);
              return this;
            },
            async toArray() {
              return selected;
            },
          };
        },
        async updateOne(query, update) {
          const index = records.findIndex((record) => matches(record, query));
          if (index === -1) return { modifiedCount: 0 };
          records[index] = { ...records[index], ...update.$set };
          return { modifiedCount: 1 };
        },
        async updateMany(query, update) {
          for (let index = 0; index < records.length; index++) {
            if (matches(records[index], query))
              records[index] = { ...records[index], ...update.$set };
          }
        },
        async deleteOne(query) {
          const index = records.findIndex((record) => matches(record, query));
          if (index !== -1) records.splice(index, 1);
        },
        async deleteMany(query) {
          for (let index = records.length - 1; index >= 0; index--)
            if (matches(records[index], query)) records.splice(index, 1);
        },
        async findOneAndDelete(query) {
          const index = records.findIndex((record) => matches(record, query));
          return index === -1 ? null : records.splice(index, 1)[0];
        },
      };
    },
  };
}
