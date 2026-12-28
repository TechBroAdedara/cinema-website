import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
});

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

test.describe("Phase 5 mobile layout smoke test", () => {
  test("homepage has no horizontal overflow and usable navigation", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Now showing" }),
    ).toBeVisible();
    await expect(page.getByLabel("Open navigation")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    const cardWidth = await page.locator(".movie-card").first().boundingBox();
    expect(cardWidth?.width ?? 0).toBeGreaterThanOrEqual(120);

    await page.getByLabel("Open navigation").click();
    const mobileNav = page.getByRole("navigation", {
      name: "Mobile navigation",
    });
    await expect(
      mobileNav.getByRole("link", { name: "Cinemas" }),
    ).toBeVisible();
    await expect(
      mobileNav.getByRole("link", { name: "Account / tickets" }),
    ).toBeVisible();
  });

  test("catalogue search and cinema detail pages fit the mobile viewport", async ({
    page,
  }) => {
    const response = await page.request.get(`${API}/public/locations`);
    const body = await response.json();
    const branchCode: string = body.data[0].branchCode;

    await page.goto("/movies");
    await expect(page.getByPlaceholder(/Search/)).toBeVisible();
    const overflowCatalogue = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowCatalogue).toBeLessThanOrEqual(2);

    await page.goto(`/cinemas/${branchCode}`);
    await expect(
      page.getByRole("link", { name: /Get directions/ }),
    ).toBeVisible();
    const overflowCinema = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowCinema).toBeLessThanOrEqual(2);
  });
});
