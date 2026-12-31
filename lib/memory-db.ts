import type { Command } from "./allowance.ts";

/**
 * A stand-in database that lives in memory. Used by the tests, and by
 * `npm run dev` when no real database is set up. Never used on Vercel.
 */
export function memoryDb(now: () => number = Date.now): Command & { keys: () => string[] } {
  type Entry = { value: string | Map<string, string>; expires?: number };
  const db = new Map<string, Entry>();
  const get = (key: string) => {
    const entry = db.get(key);
    if (entry?.expires !== undefined && entry.expires <= now()) db.delete(key);
    return db.get(key);
  };
  const hash = (key: string) => {
    if (!get(key)) db.set(key, { value: new Map() });
    return db.get(key)!.value as Map<string, string>;
  };
  const add = (key: string, by: number) => {
    const entry = get(key) ?? { value: "0" };
    entry.value = String(Number(entry.value) + by);
    db.set(key, entry);
    return Number(entry.value);
  };

  const command: Command = async (...parts) => {
    const [name, key, ...args] = parts.map(String);
    switch (name) {
      case "GET": return (get(key)?.value as string) ?? null;
      case "MGET": return [key, ...args].map((k) => (get(k)?.value as string) ?? null);
      case "SET": {
        if (args.includes("NX") && get(key)) return null;
        const ex = args.indexOf("EX");
        db.set(key, { value: args[0], expires: ex > 0 ? now() + Number(args[ex + 1]) * 1000 : undefined });
        return "OK";
      }
      case "DEL": return [key, ...args].filter((k) => get(k) && db.delete(k)).length;
      case "EXISTS": return get(key) ? 1 : 0;
      case "INCRBY": return add(key, Number(args[0]));
      case "DECRBY": return add(key, -Number(args[0]));
      case "EXPIRE":
      case "EXPIREAT": {
        const entry = get(key);
        if (!entry) return 0;
        entry.expires = name === "EXPIRE" ? now() + Number(args[0]) * 1000 : Number(args[0]) * 1000;
        return 1;
      }
      case "HSET":
        for (let i = 0; i < args.length; i += 2) hash(key).set(args[i], args[i + 1]);
        return args.length / 2;
      case "HGET": return get(key) ? (hash(key).get(args[0]) ?? null) : null;
      case "HSETNX":
        if (hash(key).has(args[0])) return 0;
        hash(key).set(args[0], args[1]);
        return 1;
      case "HDEL": return args.filter((f) => hash(key).delete(f)).length;
      case "HINCRBY": {
        const total = Number(hash(key).get(args[0]) ?? 0) + Number(args[1]);
        hash(key).set(args[0], String(total));
        return total;
      }
      case "HGETALL": return get(key) ? [...hash(key)].flat() : [];
      default: throw new Error(`memoryDb doesn't know ${name}`);
    }
  };
  return Object.assign(command, { keys: () => [...db.keys()].filter((k) => get(k)) });
}
