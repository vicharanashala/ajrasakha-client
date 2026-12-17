import React from 'react';

const SocialButton = ({ id, enabled, serverDomain, oauthPath, Icon, label }) => {
  if (!enabled) {
    return null;
  }

  return (
    <div className="mt-2 flex gap-x-2">
      <a
        aria-label={`${label}`}
        className="flex h-[54px] w-full items-center justify-center space-x-3 rounded-[14px] border border-border-medium bg-white px-5 font-medium text-text-primary transition-colors duration-200 hover:bg-surface-tertiary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-600/20 dark:bg-gray-900"
        href={`${serverDomain}/oauth/${oauthPath}`}
        data-testid={id}
      >
        <Icon />
        <p>{label}</p>
      </a>
    </div>
  );
};

export default SocialButton;
