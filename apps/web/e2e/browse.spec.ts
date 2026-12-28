import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

interface LocationRow {
  id: string;
  name: string;
  branchCode: string;
  city: string;
}

interface ShowtimeRow {
  id: string;
  availableSeats: number;
  startsAt: string;
  location: { id: string; name: string };
}

async function apiData(request: APIRequestContext, path: string): Promise<any> {
  const response = await request.get(`${API}${path}`);
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(body.success).toBe(true);
  return body.data;
}

function contrastRatio(foreground: string, background: string): number {
  const parse = (value: string) =>
    (value.match(/\d+(\.\d+)?/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number);
  const channel = (component: number) => {
    const srgb = component / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (rgb: string) => {
    const [r, g, b] = parse(rgb);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const light = Math.max(luminance(foreground), luminance(background));
  const dark = Math.min(luminance(foreground), luminance(background));
  return (light + 0.05) / (dark + 0.05);
}

async function selectLocation(page: Page, branchCode: string) {
  const selector = page.getByLabel("Select Heritage Cinema location");
  await expect(selector).toBeVisible();
  const option = selector.locator("option", { hasText: branchCode });
  const value = await option.getAttribute("value");
  expect(value).toBeTruthy();
  await selector.selectOption(value!);
}

test.describe("Phase 5 two-location browse and booking journey", () => {
  test("homepage renders CMS hero, navigation, catalogue, and promotions", async ({
    page,
  }) => {
    const banners = await apiData(page.request, "/public/banners");
    const movies = await apiData(page.request, "/public/movies");
    const promotions = await apiData(page.request, "/public/promotions");

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      banners[0].title,
    );
    await expect(
      page.getByRole("heading", { name: "Now showing" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Coming soon" }),
    ).toBeVisible();

    const isDesktop = (page.viewportSize()?.width ?? 0) > 1080;
    if (isDesktop) {
      const nav = page.getByRole("navigation", { name: "Primary navigation" });
      for (const label of [
        "Home",
        "Movies",
        "Now Showing",
        "Coming Soon",
        "Cinemas",
        "Offers",
        "About",
        "Contact",
      ]) {
        await expect(nav.getByRole("link", { name: label })).toBeVisible();
      }
      await expect(page.getByRole("link", { name: "Account" })).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Book tickets" }),
      ).toBeVisible();
    } else {
      await page.getByLabel("Open navigation").click();
      const nav = page.getByRole("navigation", { name: "Mobile navigation" });
      for (const label of [
        "Home",
        "Movies",
        "Now Showing",
        "Coming Soon",
        "Cinemas",
        "Offers",
        "About",
        "Contact",
        "Account / tickets",
        "Book tickets",
      ]) {
        await expect(nav.getByRole("link", { name: label })).toBeVisible();
      }
    }

    if (promotions.length) {
      await expect(page.getByText(promotions[0].name)).toBeVisible();
    }
    expect(movies.length).toBeGreaterThan(0);
  });

  test("published About and Contact CMS pages render", async ({ page }) => {
    await page.goto("/about");
    await expect(
      page.getByRole("heading", { name: "About Heritage Cinema" }),
    ).toBeVisible();
    await page.goto("/contact");
    await expect(
      page.getByRole("heading", { name: "Contact Heritage Cinema" }),
    ).toBeVisible();
  });

  for (const branchCode of ["LAGOS001", "ABUJA001"]) {
    test(`browses available sessions and reaches checkout at ${branchCode}`, async ({
      page,
    }) => {
      const locations = (await apiData(
        page.request,
        "/public/locations",
      )) as LocationRow[];
      const location = locations.find((item) => item.branchCode === branchCode);
      expect(location).toBeDefined();
      const showtimes = (await apiData(
        page.request,
        `/public/showtimes?locationId=${location!.id}`,
      )) as ShowtimeRow[];
      const availableIds = showtimes
        .filter((item) => item.availableSeats > 0)
        .map((item) => item.id);
      expect(availableIds.length).toBeGreaterThan(0);

      await page.goto("/");
      await selectLocation(page, branchCode);
      await page.goto(`/cinemas/${branchCode}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        location!.name,
      );
      await expect(
        page.getByRole("link", { name: /Get directions/ }),
      ).toHaveAttribute("href", /google\.com\/maps\/dir/);

      const options = page.locator("a.showtime-option");
      await expect(options).toHaveCount(availableIds.length);
      const renderedIds = await options.evaluateAll((nodes) =>
        nodes.map((node) =>
          new URL((node as HTMLAnchorElement).href).searchParams.get(
            "showtimeId",
          ),
        ),
      );
      expect(renderedIds.sort()).toEqual([...availableIds].sort());

      await options.first().click();
      await expect(
        page.getByRole("heading", { name: "Choose your tickets" }),
      ).toBeVisible();
      await page.getByLabel("Number of tickets").selectOption("2");
      await page.getByLabel("First name").fill("Ada");
      await page.getByLabel("Last name").fill("Okafor");
      await page
        .getByLabel("Email address")
        .fill(`playwright.${branchCode.toLowerCase()}@heritage.test`);
      await page.getByRole("button", { name: "Create booking" }).click();
      await expect(
        page.getByRole("heading", { name: "Complete payment" }),
      ).toBeVisible();
      const reference = (
        await page.locator(".checkout-choice p").first().textContent()
      )
        ?.replace("Booking ", "")
        .trim();
      expect(reference).toMatch(/^HC-[0-9A-F]{16}$/);
      const guestToken = await page.evaluate(
        (ref) => sessionStorage.getItem(`booking:${ref}`),
        reference!,
      );
      const cancel = await page.request.post(
        `${API}/public/admission-bookings/${reference}/cancel`,
        {
          headers: { "x-guest-token": guestToken! },
        },
      );
      expect(cancel.ok()).toBeTruthy();
    });
  }

  test("prompts to change location before checkout when the stored cinema differs", async ({
    page,
  }) => {
    const locations = (await apiData(
      page.request,
      "/public/locations",
    )) as LocationRow[];
    const lagos = locations.find((item) => item.branchCode === "LAGOS001")!;
    const abuja = locations.find((item) => item.branchCode === "ABUJA001")!;
    expect(abuja.id).not.toBe(lagos.id);
    const showtimes = (await apiData(
      page.request,
      `/public/showtimes?locationId=${lagos.id}`,
    )) as ShowtimeRow[];
    expect(showtimes.length).toBeGreaterThan(0);

    await page.goto("/");
    await selectLocation(page, "LAGOS001");
    await page.goto(`/checkout?showtimeId=${showtimes[0].id}`);
    await expect(
      page.getByRole("heading", { name: "Choose your tickets" }),
    ).toBeVisible();

    await selectLocation(page, "ABUJA001");
    await expect(
      page.getByText("Change your cinema before checkout"),
    ).toBeVisible();
    await page.getByRole("button", { name: `Switch to ${lagos.name}` }).click();
    await expect(
      page.getByRole("heading", { name: "Choose your tickets" }),
    ).toBeVisible();
    await expect(
      page.getByLabel("Select Heritage Cinema location"),
    ).toHaveValue(lagos.id);
    await expect(page.locator(".checkout-summary")).toContainText(lagos.name);
  });

  test("shows the account name in the navbar and prefills checkout email when signed in", async ({
    page,
  }) => {
    const password =
      process.env.SEED_ADMIN_PASSWORD ?? "ChangeMeStrongPassword123!";
    const candidates = [
      process.env.SEED_ADMIN_EMAIL,
      "admin@heritage.test",
      "admin@heritage.local",
    ].filter((value): value is string => Boolean(value));
    let loggedIn = false;
    for (const candidate of candidates) {
      const login = await page.request.post(`${API}/auth/login`, {
        data: { email: candidate, password },
      });
      if (login.ok()) {
        loggedIn = true;
        break;
      }
    }
    expect(loggedIn).toBeTruthy();
    const me = await apiData(page.request, "/auth/me");
    const accountName = `${me.firstName} ${me.lastName}`.trim() || me.email;

    await page.goto("/");
    if ((page.viewportSize()?.width ?? 0) > 1080) {
      await expect(page.getByRole("link", { name: accountName })).toBeVisible();
    } else {
      await page.getByLabel("Open navigation").click();
      await expect(
        page
          .getByRole("navigation", { name: "Mobile navigation" })
          .getByRole("link", { name: accountName }),
      ).toBeVisible();
    }

    const locations = (await apiData(
      page.request,
      "/public/locations",
    )) as LocationRow[];
    const showtimes = (await apiData(
      page.request,
      `/public/showtimes?locationId=${locations[0].id}`,
    )) as ShowtimeRow[];
    const available = showtimes.filter((item) => item.availableSeats > 0);
    expect(available.length).toBeGreaterThan(0);
    await page.goto(`/checkout?showtimeId=${available[0].id}`);
    await expect(page.getByLabel("Email address")).toHaveValue(me.email);
  });

  test("select dropdowns keep readable contrast across public pages", async ({
    page,
  }) => {
    const locations = (await apiData(
      page.request,
      "/public/locations",
    )) as LocationRow[];
    const showtimes = (await apiData(
      page.request,
      `/public/showtimes?locationId=${locations[0].id}`,
    )) as ShowtimeRow[];
    for (const path of [
      "/",
      "/movies",
      `/checkout?showtimeId=${showtimes[0].id}`,
    ]) {
      await page.goto(path);
      const selects = page.locator("select");
      const count = await selects.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index++) {
        const styles = await selects.nth(index).evaluate((element) => {
          const selectStyle = getComputedStyle(element);
          const option = element.querySelector("option");
          const optionStyle = option ? getComputedStyle(option) : selectStyle;
          return {
            colorScheme: selectStyle.colorScheme,
            optionColor: optionStyle.color,
            optionBackground: optionStyle.backgroundColor,
          };
        });
        expect(styles.colorScheme).toBe("dark");
        expect(
          contrastRatio(styles.optionColor, styles.optionBackground),
        ).toBeGreaterThan(7);
      }
    }
  });

  test("movie detail screenings are grouped by weekday with horizontal day bars", async ({
    page,
  }) => {
    interface ShowtimeDetail {
      id: string;
      availableTickets: number;
      startsAt: string;
      movie: { id: string; slug: string };
      location: { timezone: string };
    }
    const showtimes = (await apiData(
      page.request,
      "/public/showtimes",
    )) as ShowtimeDetail[];
    const first = showtimes.find((item) => item.availableTickets > 0)!;
    expect(first).toBeDefined();
    const nextDay = new Date(
      new Date(first.startsAt).getTime() + 24 * 60 * 60 * 1000,
    ).toISOString();
    const augmented = [
      ...showtimes.filter((item) => item.movie.id === first.movie.id),
      { ...first, id: `${first.id}-nextday`, startsAt: nextDay },
    ];

    await page.route("**/api/v1/public/showtimes*", async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.get("movieId") === first.movie.id) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: augmented }),
        });
      } else {
        await route.continue();
      }
    });

    await page.goto(`/movies/${first.movie.slug}`);
    const bars = page.locator(".showtime-day-bar");
    await expect(bars).toHaveCount(2);
    const expectedLabels = [first.startsAt, nextDay].map((value) =>
      new Intl.DateTimeFormat("en-NG", {
        weekday: "long",
        month: "short",
        day: "numeric",
        timeZone: first.location.timezone,
      }).format(new Date(value)),
    );
    await expect(bars.nth(0)).toHaveText(expectedLabels[0]);
    await expect(bars.nth(1)).toHaveText(expectedLabels[1]);
    const groups = page.locator(".showtime-day-group");
    await expect(groups.nth(0).locator(".showtime-option")).toHaveCount(1);
    await expect(groups.nth(1).locator(".showtime-option")).toHaveCount(1);
    await expect(
      page.locator(".showtime-day-group + .showtime-day-group"),
    ).toHaveCount(1);
  });
});
