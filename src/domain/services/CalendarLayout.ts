// MODEL LAYER – poziționarea evenimentelor într-o zi (top/height în px + "benzi" când se suprapun)

export interface LayoutOptions {
  dayStartMin: number;
  dayEndMin: number;
  pxPerMin: number;
  minHeightPx: number;
}

export interface Positioned<T> {
  item: T;
  top: number;
  height: number;
  lane: number;
  lanes: number;
}

interface Slot<T> {
  item: T;
  start: number;
  end: number;
  lane: number;
}

export function layoutDay<T>(
  items: T[],
  getStart: (i: T) => number,
  getDuration: (i: T) => number,
  o: LayoutOptions,
): Positioned<T>[] {
  const minMin = o.minHeightPx / o.pxPerMin;

  const slots: Slot<T>[] = items
    .map((item) => {
      const start = Math.min(Math.max(getStart(item), o.dayStartMin), o.dayEndMin - minMin);
      const end = Math.min(start + Math.max(getDuration(item), minMin), o.dayEndMin);
      return { item, start, end, lane: 0 };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const out: Positioned<T>[] = [];
  let cluster: Slot<T>[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const s of cluster) {
      out.push({
        item: s.item,
        top: (s.start - o.dayStartMin) * o.pxPerMin,
        height: (s.end - s.start) * o.pxPerMin,
        lane: s.lane,
        lanes: laneEnds.length,
      });
    }
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  for (const s of slots) {
    if (cluster.length > 0 && s.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= s.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(s.end);
    } else {
      laneEnds[lane] = s.end;
    }
    s.lane = lane;
    cluster.push(s);
    clusterEnd = Math.max(clusterEnd, s.end);
  }
  flush();
  return out;
}
