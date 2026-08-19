// Shared avatar-fallback URL builder used by both Student and Teacher pages
// wherever a user has no uploaded avatar (AppLayout sidebar, dashboards, profile settings).
export const getAvatarFallbackUrl = (
    name: string,
    background: string = '10b981',
    color?: string
): string => {
    const base = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${background}`;
    return color ? `${base}&color=${color}` : base;
};
