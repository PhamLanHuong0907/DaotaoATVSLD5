import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, MenuItem, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography, Paper, Tooltip,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  Add, Delete, Engineering, Grading, Save, RemoveCircleOutline,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';

import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { practicalExamApi, type PracticalExamCreate, type PracticalCriterion } from '@/api/practicalExamApi';
import { certTypeApi, occupationApi, type Occupation } from '@/api/catalogApi';

const blankCriterion = (i: number): PracticalCriterion => ({
  code: `C${i + 1}`,
  title: '',
  description: '',
  max_score: 10,
  weight: 1,
});

export default function PracticalExamListPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const qc = useQueryClient();

  const { data = [], isLoading } = useQuery({
    queryKey: ['practical-exams'],
    queryFn: () => practicalExamApi.list(),
  });

  const [openCreate, setOpenCreate] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<PracticalExamCreate>({
    name: '', description: '', occupation: '', skill_level: 1,
    criteria: [blankCriterion(0)], passing_score: 5,
    start_date: '', end_date: '', certificate_type: '', // Thêm 3 trường này
  });
  // Thêm phần này vào đầu component nếu chưa có:
  const { data: occupationsData } = useQuery({
    queryKey: ['occupations', 'all'],
    queryFn: () => occupationApi.list(false),
  });

  const occupationOptions = useMemo(() => [
    { value: '', label: 'Chọn ngành nghề' },
    ...(occupationsData?.map((o: Occupation) => ({ value: o.name, label: o.name })) ?? []),
  ], [occupationsData]);

  const { data: certTypesData } = useQuery({
  queryKey: ['cert-types', 'all'],
  queryFn: () => certTypeApi.list(false),
});


  const certTypeOptions = useMemo(() => [
  { value: '', label: 'Chọn loại chứng chỉ' },
  ...(certTypesData?.map((c) => ({ 
    value: c.id, // Hoặc c.name, tuỳ thuộc vào backend của bạn cần lưu ID hay Tên
    label: c.name 
  })) ?? []),
], [certTypesData]);
  const createMutation = useMutation({
    mutationFn: (data: PracticalExamCreate) => practicalExamApi.create(data),
    onSuccess: () => {
      enqueueSnackbar('Đã tạo bài thi tay nghề', { variant: 'success' });
      qc.invalidateQueries({ queryKey: ['practical-exams'] });
      setOpenCreate(false);
      // Reset lại toàn bộ form bao gồm cả 3 trường mới
      setForm({
        name: '', description: '', occupation: '', skill_level: 1,
        criteria: [blankCriterion(0)], passing_score: 5,
        start_date: '', end_date: '', certificate_type: '', 
      });
    },
    onError: (e: Error) => enqueueSnackbar(e.message, { variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => practicalExamApi.delete(id),
    onSuccess: () => {
      enqueueSnackbar('Đã xoá', { variant: 'success' });
      qc.invalidateQueries({ queryKey: ['practical-exams'] });
      setDeleteId(null);
    },
  });

  const addCriterion = () => {
    setForm((p) => ({ ...p, criteria: [...p.criteria, blankCriterion(p.criteria.length)] }));
  };
  const updateCriterion = (i: number, patch: Partial<PracticalCriterion>) => {
    setForm((p) => ({
      ...p,
      criteria: p.criteria.map((c, idx) => (idx === i ? { ...c, ...patch } : c)),
    }));
  };
  const removeCriterion = (i: number) => {
    setForm((p) => ({ ...p, criteria: p.criteria.filter((_, idx) => idx !== i) }));
  };

  return (
    <>
      <PageHeader
        title="Bài thi tay nghề"
        subtitle="Bài thi thực hành theo checklist tiêu chí — chấm điểm thủ công"
        action={
          <Button variant="contained" startIcon={<Add />} onClick={() => setOpenCreate(true)}>
            Tạo bài thi
          </Button>
        }
      />

      {isLoading ? (
        <Paper sx={{ p: 3 }}><Typography>Đang tải...</Typography></Paper>
      ) : data.length === 0 ? (
        <EmptyState message="Chưa có bài thi tay nghề nào" />
      ) : (
        <Grid container spacing={2}>
          {data.map((e) => (
            <Grid key={e.id} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card variant="outlined">
                <CardContent>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <Engineering color="primary" />
                    <Chip size="small" label={`${e.occupation} · Bậc ${e.skill_level}`} variant="outlined" />
                  </Stack>
                  <Typography variant="h6" gutterBottom>{e.name}</Typography>
                  {e.description && (
                    <Typography variant="caption" color="text.secondary" sx={{
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                    }}>{e.description}</Typography>
                  )}
                  <Stack direction="row" spacing={2} sx={{ mt: 1.5 }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Tiêu chí</Typography>
                      <Typography variant="body2">{e.criteria.length}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Điểm đạt</Typography>
                      <Typography variant="body2">{e.passing_score}/10</Typography>
                    </Box>
                  </Stack>
                  <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                    <Button
                      size="small" variant="contained" startIcon={<Grading />}
                      onClick={() => navigate(`/admin/practical-exams/${e.id}`)}
                    >
                      Chấm điểm
                    </Button>
                    <Tooltip title="Xoá">
                      <IconButton size="small" color="error" onClick={() => setDeleteId(e.id)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Create dialog */}
      <Dialog open={openCreate} onClose={() => setOpenCreate(false)} fullWidth maxWidth="md">
        <DialogTitle>Tạo bài thi tay nghề</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField fullWidth label="Tên bài thi" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField fullWidth multiline minRows={2} label="Mô tả" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <Stack direction="row" spacing={2}>
              <TextField
                select
                fullWidth
                label="Nghề"
                value={form.occupation}
                onChange={(e) => setForm({ ...form, occupation: e.target.value })}
              >
                {occupationOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select label="Bậc" value={form.skill_level}
                onChange={(e) => setForm({ ...form, skill_level: Number(e.target.value) })}
                sx={{ minWidth: 120 }}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => <MenuItem key={n} value={n}>Bậc {n}</MenuItem>)}
              </TextField>
              <TextField
                type="number" label="Điểm đạt" value={form.passing_score}
                onChange={(e) => setForm({ ...form, passing_score: Number(e.target.value) })}
                slotProps={{ htmlInput: { min: 0, max: 10, step: 0.5 } }}
                sx={{ minWidth: 120 }}
              />
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
  {/* Lịch bắt đầu */}
  <TextField
    fullWidth
    label="Lịch bắt đầu"
    type="datetime-local" // Hoặc type="date" nếu chỉ cần ngày
    InputLabelProps={{ shrink: true }} // Bắt buộc để label không đè lên placeholder
    value={form.start_date} // Tuỳ chỉnh theo tên biến state của bạn
    onChange={(e) => setForm({ ...form, start_date: e.target.value })} // Tuỳ chỉnh hàm onChange
  />

  {/* Lịch kết thúc */}
  <TextField
    fullWidth
    label="Lịch kết thúc"
    type="datetime-local"
    InputLabelProps={{ shrink: true }}
    value={form.end_date} 
    onChange={(e) => setForm({ ...form, end_date: e.target.value })} 
  />

  {/* Dropdown Chứng chỉ */}
  <TextField
    select
    fullWidth
    label="Loại chứng chỉ"
    value={form.certificate_type} 
    onChange={(e) => setForm({ ...form, certificate_type: e.target.value })} 
  >
    {certTypeOptions.map((option) => (
      <MenuItem key={option.value} value={option.value}>
        {option.label}
      </MenuItem>
    ))}
  </TextField>
</Stack>

            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="subtitle2">Tiêu chí chấm</Typography>
                <Button size="small" startIcon={<Add />} onClick={addCriterion}>Thêm tiêu chí</Button>
              </Stack>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell width={70}>Mã</TableCell>
                      <TableCell>Tên tiêu chí</TableCell>
                      <TableCell width={100} align="center">Điểm tối đa</TableCell>
                      <TableCell width={90} align="center">Trọng số</TableCell>
                      <TableCell width={50} />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {form.criteria.map((c, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <TextField size="small" value={c.code}
                            onChange={(e) => updateCriterion(i, { code: e.target.value })} />
                        </TableCell>
                        <TableCell>
                          <TextField size="small" fullWidth value={c.title}
                            onChange={(e) => updateCriterion(i, { title: e.target.value })} />
                        </TableCell>
                        <TableCell align="center">
                          <TextField size="small" type="number" value={c.max_score}
                            onChange={(e) => updateCriterion(i, { max_score: Number(e.target.value) })}
                            sx={{ width: 80 }} />
                        </TableCell>
                        <TableCell align="center">
                          <TextField size="small" type="number" value={c.weight}
                            onChange={(e) => updateCriterion(i, { weight: Number(e.target.value) })}
                            sx={{ width: 70 }} />
                        </TableCell>
                        <TableCell>
                          <IconButton size="small" color="error" onClick={() => removeCriterion(i)}>
                            <RemoveCircleOutline fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCreate(false)}>Hủy</Button>
          <Button
            variant="contained" startIcon={<Save />}
            onClick={() => createMutation.mutate(form)}
            disabled={!form.name || !form.occupation || form.criteria.length === 0 || createMutation.isPending}
          >
            Lưu
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Xoá bài thi tay nghề"
        message="Bạn có chắc chắn muốn xoá bài thi này?"
        confirmText="Xoá"
        confirmColor="error"
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </>
  );
}
