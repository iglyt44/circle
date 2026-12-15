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

async function request<T>(
  path: string,
  token?: string | null,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${apiBase}${path}`, { ...init, headers });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.detail;
    throw new Error(typeof detail === "string" ? detail : `Request failed (${response.status})`);
  }
  return payload as T;
}

export const api = {
  feed: (token?: string | null) => request<FeedItem[]>("/api/feed", token),
  communities: (token?: string | null) => request<Community[]>("/api/communities", token),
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
