import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Typography, Autocomplete, Divider, Alert,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { ArrowBack, Save, HowToReg } from '@mui/icons-material';
import dayjs from 'dayjs';
import { useSnackbar } from 'notistack';

import PageHeader from '@/components/common/PageHeader';
import { practicalExamApi, type CriterionScore } from '@/api/practicalExamApi';
import { userApi, type UserResponse } from '@/api/userApi';

export default function PracticalExamGradingPage() {
  const { examId = '' } = useParams();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const qc = useQueryClient();

  const { data: exam } = useQuery({
    queryKey: ['practical-exam', examId],
    queryFn: () => practicalExamApi.get(examId),
    enabled: !!examId,
  });

  const { data: subs = [] } = useQuery({
    queryKey: ['practical-submissions', examId],
    queryFn: () => practicalExamApi.submissions(examId),
    enabled: !!examId,
  });

  // Pool of workers to grade — all active workers; in real life filter by department
  const { data: usersResp } = useQuery({
    queryKey: ['workers-pool', exam?.occupation, exam?.skill_level],
    queryFn: () => userApi.list({
      role: 'worker',
      is_active: true,
      occupation: exam?.occupation,
      skill_level: exam?.skill_level,
      page_size: 200,
    }),
    enabled: !!exam,
  });
  const pool: UserResponse[] = usersResp?.items || [];

  const [openGrade, setOpenGrade] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserResponse | null>(null);
  const [scoreMap, setScoreMap] = useState<Record<string, number>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [overallNote, setOverallNote] = useState('');

  const openDialog = () => {
    setSelectedUser(null);
    setScoreMap({});
    setNoteMap({});
    setOverallNote('');
    setOpenGrade(true);
  };

  const gradeMutation = useMutation({
    mutationFn: (scores: CriterionScore[]) =>
      practicalExamApi.grade(examId, {
        user_id: selectedUser!.id,
        scores,
        overall_note: overallNote || undefined,
      }),
    onSuccess: (sub) => {
      enqueueSnackbar(
        `Đã chấm: ${sub.total_score}/10 — ${sub.is_passed ? 'Đạt' : 'Không đạt'}`,
        { variant: sub.is_passed ? 'success' : 'warning' },
      );
      qc.invalidateQueries({ queryKey: ['practical-submissions', examId] });
      setOpenGrade(false);
    },
    onError: (e: Error) => enqueueSnackbar(e.message, { variant: 'error' }),
  });

  if (!exam) return <Typography>Đang tải...</Typography>;

  const handleSubmitGrade = () => {
    if (!selectedUser) return;
    const scores: CriterionScore[] = exam.criteria.map((c) => ({
      code: c.code,
      score: scoreMap[c.code] ?? 0,
      note: noteMap[c.code],
    }));
    gradeMutation.mutate(scores);
  };

  // Live preview total
  const previewTotal = (() => {
    let weighted = 0;
    let totalW = 0;
    for (const c of exam.criteria) {
      const s = scoreMap[c.code];
      if (s === undefined) continue;
      const norm = Math.max(0, Math.min(s / c.max_score, 1));
      weighted += norm * c.weight;
      totalW += c.weight;
    }
    return totalW > 0 ? +(weighted / totalW * 10).toFixed(2) : 0;
  })();
  const previewPassed = previewTotal >= exam.passing_score;

  return (
    <>
      <PageHeader
        title={exam.name}
        subtitle={`${exam.occupation} · Bậc ${exam.skill_level} · Điểm đạt ${exam.passing_score}/10`}
        action={
          <Stack direction="row" spacing={1}>
            <Button startIcon={<ArrowBack />} onClick={() => navigate('/admin/practical-exams')}>
              Quay lại
            </Button>
            <Button variant="contained" startIcon={<HowToReg />} onClick={openDialog}>
              Chấm điểm thí sinh
            </Button>
          </Stack>
        }
      />

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                Tiêu chí chấm
              </Typography>
              {exam.description && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {exam.description}
                </Typography>
              )}
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Mã</TableCell>
                      <TableCell>Tên</TableCell>
                      <TableCell align="center">Tối đa</TableCell>
                      <TableCell align="center">Trọng số</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {exam.criteria.map((c) => (
                      <TableRow key={c.code}>
                        <TableCell><strong>{c.code}</strong></TableCell>
                        <TableCell>{c.title}</TableCell>
                        <TableCell align="center">{c.max_score}</TableCell>
                        <TableCell align="center">{c.weight}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                Bài đã chấm ({subs.length})
              </Typography>
              {subs.length === 0 ? (
                <Typography variant="body2" color="text.secondary">Chưa có bài chấm nào</Typography>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Thí sinh</TableCell>
                        <TableCell align="center">Điểm</TableCell>
                        <TableCell align="center">Kết quả</TableCell>
                        <TableCell>Thời gian</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {subs.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell>
                            {s.full_name}
                            <Typography variant="caption" color="text.secondary" display="block">
                              {s.employee_id}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Typography fontWeight={600}>{s.total_score}</Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Chip
                              size="small"
                              label={s.is_passed ? 'Đạt' : 'Không đạt'}
                              color={s.is_passed ? 'success' : 'error'}
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption">
                              {s.graded_at ? dayjs(s.graded_at).format('DD/MM HH:mm') : '—'}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Grading dialog */}
      <Dialog open={openGrade} onClose={() => setOpenGrade(false)} fullWidth maxWidth="md">
        <DialogTitle>Chấm điểm bài thi tay nghề</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Autocomplete
              options={pool}
              getOptionLabel={(o) => `${o.employee_id} — ${o.full_name}`}
              value={selectedUser}
              onChange={(_, v) => setSelectedUser(v)}
              renderInput={(params) => <TextField {...params} label="Chọn thí sinh" />}
            />

            {selectedUser && (
              <>
                <Divider />
                <Typography variant="subtitle2">Chấm theo từng tiêu chí</Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Tiêu chí</TableCell>
                        <TableCell width={140} align="center">Điểm</TableCell>
                        <TableCell>Ghi chú</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {exam.criteria.map((c) => (
                        <TableRow key={c.code}>
                          <TableCell>
                            <strong>{c.code}.</strong> {c.title}
                            {c.description && (
                              <Typography variant="caption" display="block" color="text.secondary">
                                {c.description}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="center">
                            <TextField
                              size="small" type="number"
                              value={scoreMap[c.code] ?? ''}
                              onChange={(e) => setScoreMap({ ...scoreMap, [c.code]: Number(e.target.value) })}
                              slotProps={{ htmlInput: { min: 0, max: c.max_score, step: 0.5 } }}
                              helperText={`/${c.max_score}`}
                              sx={{ width: 100 }}
                            />
                          </TableCell>
                          <TableCell>
                            <TextField
                              size="small" fullWidth placeholder="(tuỳ chọn)"
                              value={noteMap[c.code] || ''}
                              onChange={(e) => setNoteMap({ ...noteMap, [c.code]: e.target.value })}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                <TextField
                  fullWidth multiline minRows={2} label="Ghi chú chung"
                  value={overallNote}
                  onChange={(e) => setOverallNote(e.target.value)}
                />

                <Alert severity={previewPassed ? 'success' : 'warning'}>
                  Tổng điểm dự kiến: <strong>{previewTotal}/10</strong> — {previewPassed ? 'Đạt' : 'Không đạt'}
                </Alert>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenGrade(false)}>Hủy</Button>
          <Button
            variant="contained" startIcon={<Save />}
            onClick={handleSubmitGrade}
            disabled={!selectedUser || gradeMutation.isPending}
          >
            Lưu kết quả
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
