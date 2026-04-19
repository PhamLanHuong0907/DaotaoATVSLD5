import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Chip, Stack, TextField, MenuItem, InputAdornment, Paper,
  Table, TableHead, TableRow, TableCell, TableBody, IconButton, Tooltip,
  Pagination, Skeleton,
} from '@mui/material';
import { Add, Edit, Delete, Visibility, Search } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import dayjs from 'dayjs';

import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { examRoomApi } from '@/api/examRoomApi';
import { ExamMode, ExamRoomStatus } from '@/types/enums';
import { examModeLabels, examRoomStatusLabels } from '@/utils/vietnameseLabels';

const statusColorMap: Record<ExamRoomStatus, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  [ExamRoomStatus.SCHEDULED]: 'info',
  [ExamRoomStatus.IN_PROGRESS]: 'warning',
  [ExamRoomStatus.FINISHED]: 'success',
  [ExamRoomStatus.CANCELLED]: 'error',
};

export default function RoomListPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>('');
  const [mode, setMode] = useState<string>('');
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const pageSize = 15;

  const { data, isLoading } = useQuery({
    queryKey: ['exam-rooms', { search, status, mode, page }],
    queryFn: () => examRoomApi.list({
      search: search || undefined,
      status: (status || undefined) as ExamRoomStatus | undefined,
      exam_mode: (mode || undefined) as ExamMode | undefined,
      page,
      page_size: pageSize,
    }),
  });

  const del = useMutation({
    mutationFn: (id: string) => examRoomApi.delete(id),
    onSuccess: () => {
      enqueueSnackbar('Đã xoá phòng thi', { variant: 'success' });
      qc.invalidateQueries({ queryKey: ['exam-rooms'] });
    },
    onError: (e: Error) => enqueueSnackbar(e.message, { variant: 'error' }),
  });

  const rooms = data?.items ?? [];
  const totalPages = data?.total_pages ?? 0;

  return (
    <>
      <PageHeader
        title="Phòng thi"
        subtitle="Quản lý phòng thi của các kỳ thi"
        action={
          <Button variant="contained" startIcon={<Add />}
            onClick={() => navigate('/admin/rooms/create')}>
            Tạo phòng thi
          </Button>
        }
      />

      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
        <TextField
          size="small" placeholder="Tìm phòng thi..."
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          sx={{ minWidth: 240 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start"><Search fontSize="small" /></InputAdornment>
            ),
          }}
        />
        <TextField select size="small" label="Trạng thái" value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">Tất cả</MenuItem>
          {Object.entries(examRoomStatusLabels).map(([v, l]) => (
            <MenuItem key={v} value={v}>{l}</MenuItem>
          ))}
        </TextField>
        <TextField select size="small" label="Hình thức" value={mode}
          onChange={(e) => { setMode(e.target.value); setPage(1); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">Tất cả</MenuItem>
          {Object.entries(examModeLabels).map(([v, l]) => (
            <MenuItem key={v} value={v}>{l}</MenuItem>
          ))}
        </TextField>
      </Stack>

      {isLoading ? (
        <Stack spacing={1}>
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rectangular" height={48} />)}
        </Stack>
      ) : rooms.length === 0 ? (
        <EmptyState message="Chưa có phòng thi nào" />
      ) : (
        <Paper variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Tên phòng</TableCell>
                <TableCell>Thời gian</TableCell>
                <TableCell>Hình thức</TableCell>
                <TableCell>Địa điểm</TableCell>
                <TableCell align="right">Thí sinh</TableCell>
                <TableCell>Trạng thái</TableCell>
                <TableCell align="right">Thao tác</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rooms.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell>
                    <b>{r.name}</b>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ whiteSpace: 'nowrap' }}>
                      {dayjs(r.scheduled_start).format('DD/MM/YYYY HH:mm')}
                    </Box>
                    <Box sx={{ color: 'text.secondary', fontSize: 12 }}>
                      — {dayjs(r.scheduled_end).format('HH:mm')}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={examModeLabels[r.exam_mode]} variant="outlined" />
                  </TableCell>
                  <TableCell>{r.location || '—'}</TableCell>
                  <TableCell align="right">
                    {r.candidates.length}/{r.capacity}
                  </TableCell>
                  <TableCell>
                    <Chip size="small" color={statusColorMap[r.status]}
                      label={examRoomStatusLabels[r.status]} />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Xem chi tiết">
                      <IconButton size="small" onClick={() => navigate(`/admin/rooms/${r.id}`)}>
                        <Visibility fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Sửa">
                      <IconButton size="small" onClick={() => navigate(`/admin/rooms/${r.id}/edit`)}>
                        <Edit fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Xoá">
                      <IconButton size="small" color="error" onClick={() => setDeleteId(r.id)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      {totalPages > 1 && (
        <Stack alignItems="center" sx={{ mt: 2 }}>
          <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} />
        </Stack>
      )}

      <ConfirmDialog
        open={!!deleteId}
        title="Xoá phòng thi"
        message="Bạn có chắc muốn xoá phòng thi này?"
        confirmColor="error"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) del.mutate(deleteId); setDeleteId(null); }}
      />
    </>
  );
}
