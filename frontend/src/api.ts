export type FeedItem = {
  id: number;
  title: string;
  content: string;
  author_username: string;
  community_name: string;
  created_at: string;
  upvotes: number;
  downvotes: number;
  score: number;
  comment_count: number;
};

export type Community = {
  id: number;
  name: string;
  description: string;
  creator_id: number;
  created_at: string;
  member_count: number;
};

export type CommentItem = {
  id: number;
  content: string;
  author_id: number;
  post_id: number;
  created_at: string;
  author_username: string;
};

type AuthResponse = { access_token: string; token_type: string };
type PostResponse = {
  id: number;
  title: string;
  content: string;
  author_id: number;
  community_id: number;
  created_at: string;
  author_username: string;
  community_name: string;
};
type SearchPostItem = {
  id: number;
  title: string;
  content: string;
  author_username: string;
  community_name: string;
  created_at: string;
  score: number;
  comment_count: number;
};
type UserResponse = { id: number; username: string; email: string; created_at: string };
export type UserProfile = { id: number; username: string; created_at: string; post_count: number; comment_count: number; karma: number; follower_count: number; following_count: number };
export type UserPost = { id: number; title: string; content: string; community_name: string; created_at: string; upvotes: number; downvotes: number; score: number; comment_count: number };
export type NotificationItem = { id: number; actor_username: string; post_id: number | null; type: "comment" | "vote" | "follow"; message: string; is_read: boolean; created_at: string };

const apiBase = import.meta.env.VITE_API_BASE_URL ?? "";
export const COMMUNITY_PAGE_SIZE = 100;

type ValidationIssue = { loc?: Array<string | number>; msg?: string };

// FastAPI returns a string for most errors but a list of issues for 422
// validation errors; turn either into a readable message.
function describeError(detail: unknown, status: number): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const issue = detail[0] as ValidationIssue;
    const field = issue.loc?.filter((part) => part !== "body").join(".");
    if (issue.msg) return field ? `${field}: ${issue.msg}` : issue.msg;
  }
  return `Request failed (${status})`;
}

async function request<T>(
  path: string,
  token?: string | null,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${apiBase}${path}`, { ...init, headers });
  if (!response.ok) {
    let detail: unknown = response.statusText;
    try {
      const body = await response.json();
      detail = body.detail ?? body;
    } catch {
      /* Keep the HTTP status text when the response is not JSON. */
    }
    throw new Error(describeError(detail, response.status));
  }
  if (response.status === 204) return undefined as T;
  if (response.headers.get("content-length") === "0") return undefined as T;
  return response.json();
}

export const api = {
  health: () => request<{ status: string }>("/health"),
  feed: (token?: string | null) => request<FeedItem[]>("/api/feed", token),
  communities: (token?: string | null, offset = 0, limit = COMMUNITY_PAGE_SIZE) =>
    request<Community[]>(`/api/communities?limit=${limit}&offset=${offset}`, token),
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", null, {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  register: (username: string, email: string, password: string) =>
    request<UserResponse>("/api/auth/register", null, {
      method: "POST",
      body: JSON.stringify({ username, email, password })
    }),
  createPost: (token: string, title: string, content: string, community_id: number) =>
    request<PostResponse>("/api/posts", token, {
      method: "POST",
      body: JSON.stringify({ title, content, community_id })
    }),
  createCommunity: (token: string, name: string, description: string) =>
    request<Community>("/api/communities", token, {
      method: "POST",
      body: JSON.stringify({ name, description })
    }),
  joinCommunity: (token: string, communityId: number) =>
    request<{ id: number; username: string; joined_at: string }>(
      `/api/communities/${communityId}/join`,
      token,
      { method: "POST" }
    ),
  vote: (token: string, postId: number, value: 1 | -1) =>
    request<{ upvotes: number; downvotes: number; score: number }>(
      `/api/posts/${postId}/vote`,
      token,
      { method: "POST", body: JSON.stringify({ value }) }
    ),
  comments: (postId: number, token?: string | null) =>
    request<CommentItem[]>(`/api/posts/${postId}/comments`, token),
  addComment: (token: string, postId: number, content: string) =>
    request<CommentItem>(`/api/posts/${postId}/comments`, token, {
      method: "POST",
      body: JSON.stringify({ content })
    }),
  profile: (userId: number) => request<UserProfile>(`/api/users/${userId}`),
  userPosts: (userId: number) => request<UserPost[]>(`/api/users/${userId}/posts`),
  notifications: (token: string) => request<NotificationItem[]>("/api/notifications", token),
  markNotificationRead: (token: string, notificationId: number) =>
    request<{ detail: string }>(`/api/notifications/${notificationId}/read`, token, { method: "POST" }),
  search: (query: string) =>
    request<{
      posts: SearchPostItem[];
      communities: Array<{ id: number; name: string; description: string; creator_username: string; created_at: string }>;
      users: Array<{ id: number; username: string; created_at: string }>;
    }>(`/api/search?q=${encodeURIComponent(query)}&type=all`)
};
