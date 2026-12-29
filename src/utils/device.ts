/**
 * Server-Side Device Detection
 * 
 * Detects if the user is on a mobile device based on User-Agent header.
 * This runs on the server before the page is rendered, avoiding layout shifts.
 */

export interface DeviceInfo {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  userAgent: string;
}

/**
 * Detects device type from User-Agent string
 */
export function detectDevice(userAgent: string | null): DeviceInfo {
  const ua = userAgent || "";
  const uaLower = ua.toLowerCase();

  // Mobile device patterns
  const mobilePatterns = [
    /android/i,
    /webos/i,
    /iphone/i,
    /ipod/i,
    /blackberry/i,
    /windows phone/i,
    /mobile/i,
  ];

  // Tablet patterns (but not iPad on iOS 13+ which reports as Mac)
  const tabletPatterns = [
    /ipad/i,
    /tablet/i,
    /playbook/i,
    /silk/i,
  ];

  const isMobile = mobilePatterns.some((pattern) => pattern.test(ua));
  const isTablet = tabletPatterns.some((pattern) => pattern.test(ua)) || 
                   (uaLower.includes("ipad") && !uaLower.includes("macintosh"));
  const isDesktop = !isMobile && !isTablet;

  return {
    isMobile: isMobile || isTablet, // Treat tablets as mobile for UI purposes
    isTablet,
    isDesktop,
    userAgent: ua,
  };
}

/**
 * Get device info from headers (for use in Server Components)
 */
export function getDeviceFromHeaders(headers: Headers): DeviceInfo {
  const userAgent = headers.get("user-agent");
  return detectDevice(userAgent);
}

/**
 * Get device info from request (for use in API routes)
 */
export function getDeviceFromRequest(request: Request): DeviceInfo {
  const userAgent = request.headers.get("user-agent");
  return detectDevice(userAgent);
}

