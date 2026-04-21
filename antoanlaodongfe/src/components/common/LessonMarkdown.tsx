import { Box } from '@mui/material';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Props {
  children: string;
}

/** Render lesson content with GFM tables + sensible MUI-friendly styling. */
export default function LessonMarkdown({ children }: Props) {
  return (
    <Box sx={{
      '& p': { m: 0, mb: 1, lineHeight: 1.8 },
      '& h1, & h2, & h3, & h4': { mt: 2, mb: 1, fontWeight: 700 },
      '& ul, & ol': { pl: 3, mb: 1 },
      '& li': { mb: 0.5 },
      '& code': { bgcolor: 'action.hover', px: 0.5, borderRadius: 0.5, fontSize: '0.9em' },
      '& table': {
        borderCollapse: 'collapse', my: 1.5, width: '100%',
        display: 'block', overflowX: 'auto',
      },
      '& th, & td': {
        border: '1px solid', borderColor: 'divider',
        px: 1.5, py: 1, textAlign: 'left', verticalAlign: 'top',
      },
      '& th': { bgcolor: 'grey.100', fontWeight: 600 },
      '& tr:nth-of-type(even) td': { bgcolor: 'grey.50' },
    }}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </Box>
  );
}
