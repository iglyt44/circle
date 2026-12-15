import { expect, test } from "@playwright/test";

test("a member can register, publish, interact, and review activity", async ({ page }) => {
  const suffix = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  const author = {
    username: `author_${suffix}`,
    email: `author_${suffix}@example.com`,
    password: "Circle-test-password-2026!"
  };
  const reader = {
    username: `reader_${suffix}`,
    email: `reader_${suffix}@example.com`,
    password: "Circle-test-password-2026!"
  };
  const communityName = `e2e_${suffix}`;
  const postTitle = `Browser journey ${suffix}`;
  const commentText = `This comment was submitted by Playwright ${suffix}.`;

  await page.goto("/");
  await page.getByRole("button", { name: "Create your account" }).click();
  await page.getByLabel("Username").fill(author.username);
  await page.getByLabel("Email").fill(author.email);
  await page.getByLabel("Password").fill(author.password);
  await page.getByRole("button", { name: /Create account/ }).click();
  await expect(page.getByText("Your Circle account is ready.")).toBeVisible();

  await page.getByRole("button", { name: "Create community" }).first().click();
  await page.locator(".modal-card").getByLabel("Community name").fill(communityName);
  await page.locator(".modal-card").getByLabel("Description").fill("A browser-driven end-to-end test community.");
  await page.locator(".modal-card").getByRole("button", { name: "Create community" }).click();
  await expect(page.getByRole("button", { name: communityName, exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Create post" }).click();
  await page.locator(".modal-card select[name=\"community_id\"]").selectOption({ label: `c/${communityName}` });
  await page.getByLabel("Title").fill(postTitle);
  await page.getByLabel("What's on your mind?").fill("Verifying the complete Circle experience in a real browser.");
  await page.locator(".modal-card").getByRole("button", { name: "Publish post" }).click();
  await expect(page.getByRole("heading", { name: postTitle })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Create your account" }).click();
  await page.getByLabel("Username").fill(reader.username);
  await page.getByLabel("Email").fill(reader.email);
  await page.getByLabel("Password").fill(reader.password);
  await page.getByRole("button", { name: /Create account/ }).click();
  await expect(page.getByText("Your Circle account is ready.")).toBeVisible();

  const postCard = page.locator("article.post-card").filter({ has: page.getByRole("heading", { name: postTitle }) });
  await expect(postCard).toBeVisible();
  await postCard.getByRole("button", { name: "Upvote" }).click();
  await expect(postCard.locator(".vote-control strong")).toHaveText("1");
  await postCard.getByRole("button", { name: /comments/ }).click();
  await page.getByPlaceholder("Add to the conversation...").fill(commentText);
  await page.locator(".comments-modal").getByRole("button", { name: "Comment", exact: true }).click();
  await expect(page.getByText(commentText)).toBeVisible();
  await page.locator(".comments-modal").getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign in" }).first().click();
  await page.locator(".modal-card").getByLabel("Email").fill(author.email);
  await page.locator(".modal-card").getByLabel("Password").fill(author.password);
  await page.locator(".modal-card").getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Welcome back.")).toBeVisible();

  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  await expect(page.getByText(`${reader.username} commented on your post`)).toBeVisible();
  await expect(page.getByText(`${reader.username} voted on your post`)).toBeVisible();

  await page.getByRole("button", { name: "View your profile" }).click();
  await expect(page.getByRole("heading", { name: author.username })).toBeVisible();
  await expect(page.locator(".profile-stats > div").nth(1).locator("strong")).toHaveText("1");
  await expect(page.getByRole("heading", { name: postTitle })).toBeVisible();
});
