import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCheck,
  ChevronDown,
  Circle,
  Compass,
  Hash,
  LogIn,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Send,
  Sparkles,
  Users,
  X
} from "lucide-react";
import { api, type CommentItem, type Community, type FeedItem, type NotificationItem, type UserPost, type UserProfile } from "./api";

type AuthMode = "login" | "register";
type SearchData = Awaited<ReturnType<typeof api.search>>;

function timeAgo(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function initials(value: string) {
  return value.slice(0, 2).toUpperCase();
}

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem("circle_token"));
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [activeCommunity, setActiveCommunity] = useState<number | null>(null);
  const [tab, setTab] = useState<"home" | "communities">("home");
  const [query, setQuery] = useState("");
  const [searchData, setSearchData] = useState<SearchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [postOpen, setPostOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<FeedItem | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profilePosts, setProfilePosts] = useState<UserPost[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [joiningCommunities, setJoiningCommunities] = useState<number[]>([]);
  const [joinedCommunities, setJoinedCommunities] = useState<number[]>([]);
  const [votingPosts, setVotingPosts] = useState<number[]>([]);
  const [readingNotifications, setReadingNotifications] = useState<number[]>([]);
  const profileRequest = useRef(0);
  const commentsRequest = useRef(0);
  const notificationsRequest = useRef(0);
  const refreshRequest = useRef(0);

  async function refresh() {
    const requestId = ++refreshRequest.current;
    setLoading(true);
    setError("");
    try {
      const [nextFeed, nextCommunities] = await Promise.all([
        api.feed(token),
        api.communities(token)
      ]);
      if (requestId !== refreshRequest.current) return;
      setFeed(nextFeed);
      setCommunities(nextCommunities);
    } catch (err) {
      if (requestId === refreshRequest.current) setError(err instanceof Error ? err.message : "Could not load Circle.");
    } finally {
      if (requestId === refreshRequest.current) setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [token]);

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      return;
    }
    const requestId = ++notificationsRequest.current;
    setNotificationsLoading(true);
    api.notifications(token).then((items) => {
      if (requestId === notificationsRequest.current) setNotifications(items);
    }).catch(() => {
      if (requestId === notificationsRequest.current) setNotifications([]);
    }).finally(() => {
      if (requestId === notificationsRequest.current) setNotificationsLoading(false);
    });
    return () => { notificationsRequest.current += 1; };
  }, [token]);

  function getSignedInUserId() {
    if (!token) return null;
    try {
      const payload = token.split(".")[1];
      if (!payload) return null;
      const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
      const decoded = JSON.parse(window.atob(padded));
      const id = Number(decoded.sub);
      return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
      return null;
    }
  }

  async function openProfile(userId: number) {
    const requestId = ++profileRequest.current;
    setProfileLoading(true);
    setNotificationsOpen(false);
    setProfile(null);
    setProfilePosts([]);
    try {
      const [nextProfile, nextPosts] = await Promise.all([api.profile(userId), api.userPosts(userId)]);
      if (requestId !== profileRequest.current) return;
      setProfile(nextProfile);
      setProfilePosts(nextPosts);
      setTab("home");
      setActiveCommunity(null);
    } catch (err) {
      if (requestId === profileRequest.current) setNotice(err instanceof Error ? err.message : "Could not load profile.");
    } finally {
      if (requestId === profileRequest.current) setProfileLoading(false);
    }
  }

  async function openNotifications() {
    if (!token) {
      setAuthMode("login");
      return;
    }
    if (notificationsOpen) {
      setNotificationsOpen(false);
      return;
    }
    const requestId = ++notificationsRequest.current;
    setNotificationsLoading(true);
    profileRequest.current += 1;
    setProfileLoading(false);
    setNotificationsOpen(true);
    setProfile(null);
    setProfileLoading(false);
    setActiveCommunity(null);
    setTab("home");
    try {
      const nextNotifications = await api.notifications(token);
      if (requestId === notificationsRequest.current) setNotifications(nextNotifications);
    } catch (err) {
      if (requestId === notificationsRequest.current) setNotice(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      if (requestId === notificationsRequest.current) setNotificationsLoading(false);
    }
  }

  async function readNotification(item: NotificationItem) {
    if (!token) return;
    if (readingNotifications.includes(item.id) || item.is_read) return;
    setReadingNotifications((current) => [...current, item.id]);
    try {
      await api.markNotificationRead(token, item.id);
      setNotifications((current) => current.map((entry) => entry.id === item.id ? { ...entry, is_read: true } : entry));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not update notification.");
    } finally {
      setReadingNotifications((current) => current.filter((id) => id !== item.id));
    }
  }

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setSearchData(null);
      return;
    }
    setSearchData(null);
    let active = true;
    const handle = window.setTimeout(async () => {
      try {
        const result = await api.search(term);
        if (active) setSearchData(result);
      } catch {
        if (active) setSearchData(null);
      }
    }, 280);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [query]);

  // Every overlay can be dismissed consistently with Escape. Lock background
  // scrolling while a modal is open so the page does not move behind it.
  useEffect(() => {
    const modalOpen = Boolean(authMode || postOpen || communityOpen || selectedPost);
    if (!modalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (selectedPost) setSelectedPost(null);
      else if (communityOpen) setCommunityOpen(false);
      else if (postOpen) setPostOpen(false);
      else setAuthMode(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [authMode, postOpen, communityOpen, selectedPost]);

  const selectedCommunity = communities.find((community) => community.id === activeCommunity);
  const visibleFeed = useMemo(
    () => activeCommunity
      ? feed.filter((post) => post.community_name === selectedCommunity?.name)
      : feed,
    [feed, activeCommunity, selectedCommunity]
  );

  function signOut() {
    sessionStorage.removeItem("circle_token");
    setToken(null);
    profileRequest.current += 1;
    commentsRequest.current += 1;
    notificationsRequest.current += 1;
    setProfileLoading(false);
    setProfile(null);
    setProfilePosts([]);
    setNotifications([]);
    setNotificationsLoading(false);
    setJoinedCommunities([]);
    setVotingPosts([]);
    setReadingNotifications([]);
    setNotificationsOpen(false);
    setActiveCommunity(null);
    setTab("home");
    setNotice("You have signed out.");
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    const username = String(data.get("username") ?? "");
    setBusy(true);
    setError("");
    try {
      if (authMode === "register") {
        await api.register(username, email, password);
      }
      const result = await api.login(email, password);
      sessionStorage.setItem("circle_token", result.access_token);
      setToken(result.access_token);
      setAuthMode(null);
      setNotice(authMode === "register" ? "Your Circle account is ready." : "Welcome back.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setPostOpen(false);
      setAuthMode("login");
      return;
    }
    const data = new FormData(event.currentTarget);
    const communityId = Number(data.get("community_id"));
    setBusy(true);
    try {
      await api.createPost(
        token,
        String(data.get("title") ?? ""),
        String(data.get("content") ?? ""),
        communityId
      );
      setPostOpen(false);
      setNotice("Your post is live.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish your post.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCommunity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setAuthMode("login");
      return;
    }
    const data = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await api.createCommunity(
        token,
        String(data.get("name") ?? ""),
        String(data.get("description") ?? "")
      );
      setCommunityOpen(false);
      setNotice("Community created.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create community.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(communityId: number) {
    if (!token) {
      setAuthMode("login");
      return;
    }
    if (joiningCommunities.includes(communityId)) return;
    setJoiningCommunities((current) => [...current, communityId]);
    try {
      await api.joinCommunity(token, communityId);
      setJoinedCommunities((current) => current.includes(communityId) ? current : [...current, communityId]);
      setNotice("You joined the community.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not join community.");
    } finally {
      setJoiningCommunities((current) => current.filter((id) => id !== communityId));
    }
  }

  async function openComments(post: FeedItem) {
    const requestId = ++commentsRequest.current;
    setSelectedPost(post);
    setComments([]);
    setCommentsLoading(true);
    try {
      const nextComments = await api.comments(post.id, token);
      if (requestId === commentsRequest.current) setComments(nextComments);
    } catch (err) {
      if (requestId === commentsRequest.current) {
        setNotice(err instanceof Error ? err.message : "Could not load comments.");
        setComments([]);
      }
    } finally {
      if (requestId === commentsRequest.current) setCommentsLoading(false);
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedPost) {
      setSelectedPost(null);
      setAuthMode("login");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    const content = String(data.get("content") ?? "").trim();
    if (!content) return;
    setBusy(true);
    try {
      const created = await api.addComment(token, selectedPost.id, content);
      setComments((current) => [...current, created]);
      await refresh();
      form.reset();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not add comment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVote(postId: number, value: 1 | -1) {
    if (!token) {
      setAuthMode("login");
      return;
    }
    if (votingPosts.includes(postId)) return;
    setVotingPosts((current) => [...current, postId]);
    try {
      await api.vote(token, postId, value);
      const nextFeed = await api.feed(token);
      setFeed(nextFeed);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not register your vote.");
    } finally {
      setVotingPosts((current) => current.filter((id) => id !== postId));
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark"><Circle size={25} strokeWidth={2.7} /></span>
          <span>circle<span className="brand-period">.</span></span>
        </a>

        <button className={`nav-link ${tab === "home" ? "active" : ""}`} onClick={() => { profileRequest.current += 1; setProfileLoading(false); setTab("home"); setActiveCommunity(null); setProfile(null); setNotificationsOpen(false); }}>
          <Compass size={18} /> Home
        </button>
        <button className={`nav-link ${tab === "communities" ? "active" : ""}`} onClick={() => { profileRequest.current += 1; setProfileLoading(false); setTab("communities"); setActiveCommunity(null); setProfile(null); setNotificationsOpen(false); }}>
          <Users size={18} /> Communities
        </button>

        <div className="sidebar-section">
          <div className="section-heading"><span>Your circles</span><button className="icon-button small" onClick={() => setCommunityOpen(true)} aria-label="Create community"><Plus size={16} /></button></div>
          {communities.slice(0, 7).map((community) => (
            <button key={community.id} className={`community-nav ${activeCommunity === community.id ? "selected" : ""}`} onClick={() => { profileRequest.current += 1; setProfileLoading(false); setProfile(null); setActiveCommunity(community.id); setTab("home"); }}>
              <span className="community-glyph"><Hash size={14} /></span>
              <span className="community-nav-name">{community.name}</span>
            </button>
          ))}
          {communities.length === 0 && <p className="muted tiny">Your communities will appear here.</p>}
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Sparkles size={17} />
            <strong>Good conversations start here.</strong>
            <span>Find a corner of the internet that feels like yours.</span>
          </div>
          {token ? (
            <button className="account-link" onClick={signOut}><LogOut size={17} /> Sign out</button>
          ) : (
            <button className="account-link" onClick={() => setAuthMode("login")}><LogIn size={17} /> Sign in</button>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><Circle size={22} /> circle<span className="brand-period">.</span></div>
          <div className="search-wrap">
            <Search size={18} />
            <input aria-label="Search posts, people and communities" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search posts, people, communities..." />
            {query && <button className="icon-button small" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
            {searchData && (
              <div className="search-popover">
                <div className="search-group-title">Posts</div>
                {searchData.posts.slice(0, 4).map((item) => <button key={item.id} onClick={() => { setQuery(""); profileRequest.current += 1; setProfileLoading(false); setActiveCommunity(null); setProfile(null); setNotificationsOpen(false); setTab("home"); const match = feed.find((post) => post.id === item.id); if (match) void openComments(match); }}><span>{item.title}</span><small>in c/{item.community_name}</small></button>)}
                <div className="search-group-title">Communities</div>
                {searchData.communities.slice(0, 4).map((item) => <button key={item.id} onClick={() => { setQuery(""); profileRequest.current += 1; setProfileLoading(false); setProfile(null); setNotificationsOpen(false); const match = communities.find((community) => community.id === item.id); if (match) setActiveCommunity(match.id); else setActiveCommunity(null); setTab("home"); }}><span>c/{item.name}</span><small>{item.description}</small></button>)}
                <div className="search-group-title">People</div>
                {searchData.users.slice(0, 3).map((item) => <div className="search-person" key={item.id}><span className="avatar mini">{initials(item.username)}</span><button className="profile-search-link" onClick={() => { setQuery(""); void openProfile(item.id); }}>{item.username}</button></div>)}
                {!searchData.posts.length && !searchData.communities.length && !searchData.users.length && <p className="muted tiny search-empty">No results found.</p>}
              </div>
            )}
          </div>
          <div className="topbar-actions">
            {token && <button className="icon-button notification-button" title="Notifications" onClick={() => void openNotifications()}><Bell size={19} />{notifications.some((item) => !item.is_read) && <span className="notification-dot" />}</button>}
            {token ? <button className="avatar user-avatar" title="View profile" aria-label="View your profile" onClick={() => { const id = getSignedInUserId(); if (id) void openProfile(id); }}>{initials(profile?.username ?? "You")}</button> : <button className="button button-dark compact" onClick={() => setAuthMode("login")}>Sign in</button>}
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Primary navigation">
          <button className={tab === "home" && !activeCommunity && !profile && !notificationsOpen ? "active" : ""} onClick={() => { profileRequest.current += 1; setProfileLoading(false); setTab("home"); setActiveCommunity(null); setProfile(null); setNotificationsOpen(false); }}>
            <Compass size={19} /><span>Home</span>
          </button>
          <button className={tab === "communities" && !profile && !notificationsOpen ? "active" : ""} onClick={() => { profileRequest.current += 1; setProfileLoading(false); setTab("communities"); setActiveCommunity(null); setProfile(null); setNotificationsOpen(false); }}>
            <Users size={19} /><span>Explore</span>
          </button>
          <button className="mobile-create" onClick={() => token ? setPostOpen(true) : setAuthMode("login")} aria-label="Create post">
            <Plus size={21} /><span>Post</span>
          </button>
          <button className={notificationsOpen ? "active" : ""} onClick={() => void openNotifications()}>
            <Bell size={19} /><span>Activity</span>
          </button>
          <button className={profile ? "active" : ""} onClick={() => { const id = getSignedInUserId(); if (id) void openProfile(id); else setAuthMode("login"); }}>
            <Users size={19} /><span>Profile</span>
          </button>
        </nav>

        <div className="content-grid">
          <section className="feed-column">
            <div className="page-heading">
              <div>
                <div className="eyebrow">{activeCommunity ? "COMMUNITY" : tab === "communities" ? "DISCOVER" : "YOUR DAILY SCROLL"}</div>
                <h1>{activeCommunity ? `c/${selectedCommunity?.name ?? "community"}` : tab === "communities" ? "Find your people." : "A little more connected."}</h1>
                <p>{activeCommunity ? selectedCommunity?.description : tab === "communities" ? "Explore communities built around what you love." : "Fresh ideas, familiar interests, and conversations worth having."}</p>
              </div>
              <button className="button button-dark" onClick={() => token ? setPostOpen(true) : setAuthMode("login")}><Plus size={17} /> Create post</button>
            </div>

            {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14} /></button></div>}
            {error && <div className="error-banner"><span>{error}</span><div className="error-actions"><button className="text-action" onClick={() => void refresh()}>Retry</button><button onClick={() => setError("")} aria-label="Dismiss"><X size={14} /></button></div></div>}

            {notificationsOpen ? (
              <section className="feature-panel">
                <div className="page-heading"><div><div className="eyebrow">YOUR ACTIVITY</div><h1>Notifications</h1><p>Updates from people and conversations around Circle.</p></div></div>
                {notificationsLoading ? <div className="loading-card"><span className="spinner" /> Loading notifications...</div> : notifications.length ? <div className="notification-list">{notifications.map((item) => (
                  <article className={`notification-item ${item.is_read ? "" : "unread"}`} key={item.id}>
                    <div className="notification-symbol"><Bell size={16} /></div>
                    <div className="notification-copy"><strong>{item.message}</strong><small>{timeAgo(item.created_at)} · {item.type}</small></div>
                    {!item.is_read && <button className="icon-button" title="Mark as read" disabled={readingNotifications.includes(item.id)} onClick={() => void readNotification(item)}><CheckCheck size={17} /></button>}
                  </article>
                ))}</div> : <div className="empty-state"><h3>You're all caught up.</h3><p>New activity will show up here.</p></div>}
              </section>
            ) : profileLoading ? <div className="loading-card"><span className="spinner" /> Loading profile...</div> : profile ? (
              <section className="feature-panel">
                <div className="profile-header">
                  <span className="profile-avatar">{initials(profile.username)}</span>
                  <div><div className="eyebrow">CIRCLE MEMBER</div><h1>{profile.username}</h1><p>Member since {new Date(profile.created_at).toLocaleDateString()}</p></div>
                </div>
                <div className="profile-stats">
                  <div><strong>{profile.karma}</strong><span>Karma</span></div><div><strong>{profile.post_count}</strong><span>Posts</span></div><div><strong>{profile.comment_count}</strong><span>Comments</span></div><div><strong>{profile.follower_count}</strong><span>Followers</span></div><div><strong>{profile.following_count}</strong><span>Following</span></div>
                </div>
                <div className="rail-heading"><strong>Posts by {profile.username}</strong></div>
                <div className="feed-list">{profilePosts.length ? profilePosts.map((post) => <article className="post-card" key={post.id}><div className="post-meta"><strong>c/{post.community_name}</strong><span>·</span><span>{timeAgo(post.created_at)}</span></div><h2>{post.title}</h2><p className="post-content">{post.content}</p><div className="post-footer"><span>{post.score} points</span><span>{post.comment_count} comments</span></div></article>) : <div className="empty-state"><h3>No posts yet.</h3><p>This member hasn't posted anything.</p></div>}</div>
                <button className="button button-outline compact" onClick={() => { setProfile(null); setProfilePosts([]); }}>Back to feed</button>
              </section>
            ) : tab === "communities" && !activeCommunity ? (
              <div className="community-grid">
                {communities.map((community, index) => (
                  <article className="community-card" key={community.id}>
                    <div className={`community-cover cover-${index % 4}`}><Hash size={24} /></div>
                    <div className="community-card-body">
                      <div className="community-card-title">c/{community.name}</div>
                      <p>{community.description}</p>
                      <div className="community-card-footer"><span>{community.member_count} members</span><button className="button button-outline compact" disabled={joiningCommunities.includes(community.id) || joinedCommunities.includes(community.id)} onClick={() => void handleJoin(community.id)}>{joiningCommunities.includes(community.id) ? "Joining..." : joinedCommunities.includes(community.id) ? "Joined" : "Join"}</button></div>
                    </div>
                  </article>
                ))}
                <button className="community-create-card" onClick={() => setCommunityOpen(true)}><span><Plus size={22} /></span><strong>Create a community</strong><small>Start a space around something you care about.</small></button>
              </div>
            ) : (
              <div className="feed-list">
                {loading ? <div className="loading-card"><span className="spinner" /> Loading your feed...</div> :
                  visibleFeed.length ? visibleFeed.map((post) => (
                    <article className="post-card" key={post.id}>
                      <div className="post-meta">
                        <span className="post-community-icon"><Hash size={14} /></span>
                        <strong>c/{post.community_name}</strong>
                        <span className="meta-dot">·</span>
                        <span>{timeAgo(post.created_at)}</span>
                      </div>
                      <h2>{post.title}</h2>
                      <p className="post-content">{post.content}</p>
                      <div className="post-footer">
                        <div className="vote-control">
                          <button disabled={votingPosts.includes(post.id)} onClick={() => void handleVote(post.id, 1)} aria-label="Upvote"><ArrowUp size={17} /></button>
                          <strong>{post.score}</strong>
                          <button disabled={votingPosts.includes(post.id)} onClick={() => void handleVote(post.id, -1)} aria-label="Downvote"><ArrowDown size={17} /></button>
                        </div>
                        <span className="post-author"><span className="avatar mini">{initials(post.author_username)}</span> {post.author_username}</span>
                        <button className="post-comments" onClick={() => void openComments(post)}><MessageCircle size={16} /> {post.comment_count} comments</button>
                      </div>
                    </article>
                  )) : <div className="empty-state"><div className="empty-icon"><MessageCircle size={24} /></div><h3>It's quiet in here.</h3><p>Be the first to start a conversation in this space.</p><button className="button button-dark" onClick={() => token ? setPostOpen(true) : setAuthMode("login")}><Plus size={16} /> Create a post</button></div>}
              </div>
            )}
          </section>

          <aside className="right-rail">
            <section className="welcome-card">
              <div className="welcome-orb"><Circle size={30} /></div>
              <div className="eyebrow">WELCOME TO CIRCLE</div>
              <h3>Find your corner of the internet.</h3>
              <p>Join thoughtful communities, share what matters, and meet people who get it.</p>
              {!token && <button className="button button-light full" onClick={() => setAuthMode("register")}>Create your account <ChevronDown size={15} /></button>}
            </section>

            <section className="rail-section">
              <div className="rail-heading"><strong>Popular communities</strong><button onClick={() => { profileRequest.current += 1; setProfileLoading(false); setProfile(null); setNotificationsOpen(false); setActiveCommunity(null); setTab("communities"); }}>See all</button></div>
              {communities.slice(0, 5).map((community, index) => (
                <button className="rail-community" key={community.id} onClick={() => { profileRequest.current += 1; setProfileLoading(false); setProfile(null); setNotificationsOpen(false); setActiveCommunity(community.id); setTab("home"); }}>
                  <span className={`rail-community-icon cover-${index % 4}`}><Hash size={15} /></span>
                  <span className="rail-community-text"><strong>c/{community.name}</strong><small>{community.member_count} members</small></span>
                  <span className="rail-chevron">›</span>
                </button>
              ))}
              {!communities.length && <p className="muted tiny">Communities are waiting to be created.</p>}
            </section>

            <section className="rail-cta">
              <div><strong>Have an idea?</strong><span>Build a community around it.</span></div>
              <button className="icon-button" onClick={() => token ? setCommunityOpen(true) : setAuthMode("login")} aria-label="Create community"><Plus size={18} /></button>
            </section>
            <p className="footer-copy">Circle · A place to belong<br />Made for better conversations.</p>
          </aside>
        </div>
      </main>

      {authMode && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthMode(null); }}>
          <section className="modal-card auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title">
            <button className="modal-close" onClick={() => setAuthMode(null)} aria-label="Close"><X size={18} /></button>
            <div className="modal-mark"><Circle size={27} /></div>
            <div className="eyebrow">{authMode === "login" ? "WELCOME BACK" : "GET STARTED"}</div>
            <h2 id="auth-dialog-title">{authMode === "login" ? "Good to see you." : "Find your people."}</h2>
            <p className="modal-subtitle">{authMode === "login" ? "Sign in and pick up where you left off." : "Create an account and find your corner."}</p>
            <form onSubmit={handleAuth} className="form-stack">
              {error && <p className="form-error" role="alert">{error}</p>}
              {authMode === "register" && <label>Username<input name="username" minLength={3} maxLength={50} required placeholder="your_username" /></label>}
              <label>Email<input name="email" type="email" required placeholder="you@example.com" /></label>
              <label>Password<input name="password" type="password" minLength={8} required placeholder="At least 8 characters" /></label>
              <button className="button button-dark full" disabled={busy}>{busy ? "Please wait..." : authMode === "login" ? "Sign in" : "Create account"}<Send size={15} /></button>
            </form>
            <div className="modal-switch">{authMode === "login" ? "New to Circle?" : "Already have an account?"} <button onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "Create account" : "Sign in"}</button></div>
          </section>
        </div>
      )}

      {postOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPostOpen(false); }}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-post-title">
            <button className="modal-close" onClick={() => setPostOpen(false)} aria-label="Close"><X size={18} /></button>
            <div className="eyebrow">START A CONVERSATION</div>
            <h2 id="create-post-title">Create a post</h2>
            <p className="modal-subtitle">Share something worth talking about.</p>
            <form className="form-stack" onSubmit={handleCreatePost}>
              {error && <p className="form-error" role="alert">{error}</p>}
              <label>Community<select name="community_id" required defaultValue={activeCommunity ?? communities[0]?.id ?? ""}>{communities.map((community) => <option key={community.id} value={community.id}>c/{community.name}</option>)}</select></label>
              <label>Title<input name="title" maxLength={200} required placeholder="Give your post a clear title" /></label>
              <label>What's on your mind?<textarea name="content" rows={5} required placeholder="Write something..." /></label>
              <button className="button button-dark full" disabled={busy || !communities.length}>{busy ? "Publishing..." : "Publish post"}<Send size={15} /></button>
            </form>
          </section>
        </div>
      )}

      {selectedPost && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { commentsRequest.current += 1; setSelectedPost(null); setCommentsLoading(false); } }}>
          <section className="modal-card comments-modal" role="dialog" aria-modal="true" aria-labelledby="discussion-dialog-title">
            <button className="modal-close" onClick={() => { commentsRequest.current += 1; setSelectedPost(null); setCommentsLoading(false); }} aria-label="Close"><X size={18} /></button>
            <div className="eyebrow">DISCUSSION · c/{selectedPost.community_name}</div>
            <h2 id="discussion-dialog-title">{selectedPost.title}</h2>
            <p className="modal-subtitle">{selectedPost.content}</p>
            <div className="comments-list">
              {commentsLoading ? <p className="muted tiny">Loading comments...</p> :
                comments.length ? comments.map((comment) => (
                  <article className="comment-item" key={comment.id}>
                    <span className="avatar mini">{initials(comment.author_username)}</span>
                    <div><strong>{comment.author_username}</strong><p>{comment.content}</p><small>{timeAgo(comment.created_at)}</small></div>
                  </article>
                )) : <p className="muted tiny">No comments yet. Start the conversation.</p>}
            </div>
            <form className="comment-form" onSubmit={handleAddComment}>
              <textarea name="content" rows={3} required placeholder={token ? "Add to the conversation..." : "Sign in to comment"} />
              <button className="button button-dark" disabled={busy}>{busy ? "Sending..." : "Comment"}<Send size={14} /></button>
            </form>
          </section>
        </div>
      )}

      {communityOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommunityOpen(false); }}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-community-title">
            <button className="modal-close" onClick={() => setCommunityOpen(false)} aria-label="Close"><X size={18} /></button>
            <div className="eyebrow">MAKE A SPACE</div>
            <h2 id="create-community-title">Create a community</h2>
            <p className="modal-subtitle">Give people a place to gather around a shared interest.</p>
            <form className="form-stack" onSubmit={handleCreateCommunity}>
              {error && <p className="form-error" role="alert">{error}</p>}
              <label>Community name<input name="name" maxLength={100} required placeholder="e.g. filmphotography" /></label>
              <label>Description<textarea name="description" rows={3} required placeholder="What is this community about?" /></label>
              <button className="button button-dark full" disabled={busy}>{busy ? "Creating..." : "Create community"}<Plus size={16} /></button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
