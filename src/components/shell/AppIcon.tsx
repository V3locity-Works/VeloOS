import React from 'react';
import { BookOpen, FolderCode, Sliders, StickyNote, Terminal } from 'lucide-react';
import { AppId } from '../../types/velo';

interface AppIconProps {
  appId: AppId;
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, className = 'w-4 h-4' }) => {
  switch (appId) {
    case 'files':
      return <FolderCode className={className} />;
    case 'terminal':
      return <Terminal className={className} />;
    case 'notes':
      return <StickyNote className={className} />;
    case 'settings':
      return <Sliders className={className} />;
    case 'guide':
      return <BookOpen className={className} />;
  }
};
