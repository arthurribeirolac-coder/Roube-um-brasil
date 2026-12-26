declare namespace Cloudflare {
  interface Env {
    ARENA_LINK?: string;
    ARENA_ADMIN?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
