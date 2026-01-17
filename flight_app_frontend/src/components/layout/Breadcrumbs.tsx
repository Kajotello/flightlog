import { Breadcrumbs as MuiBreadcrumbs, Link, Typography } from '@mui/material';
import { NavigateNext } from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Breadcrumbs() {
  const location = useLocation();
  const navigate = useNavigate();
  
  const pathnames = location.pathname.split('/').filter((x) => x);
  
  if (pathnames.length === 0) {
    return null;
  }
  
  return (
    <MuiBreadcrumbs
      separator={<NavigateNext fontSize="small" />}
      aria-label="breadcrumb"
      sx={{ mb: 2 }}
    >
      <Link
        component="button"
        variant="body1"
        onClick={() => navigate('/')}
        sx={{ cursor: 'pointer' }}
      >
        Home
      </Link>
      {pathnames.map((name, index) => {
        const routeTo = `/${pathnames.slice(0, index + 1).join('/')}`;
        const isLast = index === pathnames.length - 1;
        const displayName = name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');
        
        return isLast ? (
          <Typography key={routeTo} color="text.primary">
            {displayName}
          </Typography>
        ) : (
          <Link
            key={routeTo}
            component="button"
            variant="body1"
            onClick={() => navigate(routeTo)}
            sx={{ cursor: 'pointer' }}
          >
            {displayName}
          </Link>
        );
      })}
    </MuiBreadcrumbs>
  );
}

