# Bọc bộ giải mã từng ký hiệu của homr trong một Loop: cả khuông đọc trong một lượt gọi, phép tính mỗi bước giữ nguyên.
import sys, numpy as np, onnx
from onnx import TensorProto as T, helper as h, numpy_helper as nh
m = onnx.load(sys.argv[1]); g = m.graph
IN = ['rhythms', 'pitchs', 'lifts', 'articulations', 'slurs']; NEXT = ['out_rhythms', 'out_pitchs', 'out_lifts', 'out_articulations', 'out_slurs']
ROW = ['out_rhythms', 'out_pitchs', 'out_lifts', 'out_articulations', 'out_slurs', 'out_positions']; N = 32
vi = h.make_tensor_value_info; c = lambda a, n, t=np.int64: nh.from_array(np.array(a, dtype=t), n); K = [1, 8, None, 64]
body = [h.make_node('Reshape', ['dk_i', 'dk_1'], ['cache_len'])] + list(g.node)
for o in ROW: body.append(h.make_node('ArgMax', [o], [o + '_best'], axis=-1, keepdims=0))
body += [h.make_node('Concat', [o + '_best' for o in ROW], ['dk_row2'], axis=1), h.make_node('Reshape', ['dk_row2', 'dk_flat'], ['dk_row']),
  h.make_node('Reshape', ['out_rhythms_best', 'dk_scalar'], ['dk_r']), h.make_node('Equal', ['dk_r', 'dk_eos'], ['dk_end']), h.make_node('Not', ['dk_end'], ['dk_go']),
  h.make_node('Slice', ['context', 'dk_0', 'dk_1', 'dk_1'], ['dk_context'])]
state_in = IN + ['context'] + [f'cache_in{i}' for i in range(N)]; state_out = [o + '_best' for o in NEXT] + ['dk_context'] + [f'cache_out{i}' for i in range(N)]
ty = lambda n: vi(n, T.INT64, [1, 1]) if n in IN or n.endswith('_best') else vi(n, T.FLOAT, [1, None, 512]) if 'context' in n else vi(n, T.FLOAT, K)
loop = h.make_graph(body, 'mot_buoc', [vi('dk_i', T.INT64, []), vi('dk_c', T.BOOL, [])] + [ty(n) for n in state_in], [vi('dk_go', T.BOOL, [])] + [ty(n) for n in state_out] + [vi('dk_row', T.INT64, [6]), vi('attention', T.FLOAT, [2])])
init = list(g.initializer) + [c([1], 'dk_1'), c([0], 'dk_0'), c([-1], 'dk_flat'), c(np.zeros(0), 'dk_scalar'), c(2, 'dk_eos'), c(608, 'dk_max'), c([[1]], 'dk_bos'), c([[0]], 'dk_none'), nh.from_array(np.array(True), 'dk_true'), nh.from_array(np.zeros((1, 8, 0, 64), np.float32), 'dk_empty')]
node = h.make_node('Loop', ['dk_max', 'dk_true', 'dk_bos'] + ['dk_none'] * 4 + ['dk_ctx'] + ['dk_empty'] * N, [f'dk_last{i}' for i in range(len(state_in))] + ['tokens', 'centers'], body=loop)
new = h.make_graph([node], 'khuong', [vi('dk_ctx', T.FLOAT, [1, 1280, 512])], [vi('tokens', T.INT64, [None, 6]), vi('centers', T.FLOAT, [None, 2])], init)
out = h.make_model(new, opset_imports=[o for o in m.opset_import if o.domain in ('', 'com.microsoft')], ir_version=m.ir_version); onnx.save(out, sys.argv[2])
