// Bernhard, arXiv:2604.07160v1, Fig. 3. Facet letters follow the paper.
const josehedron = {
  vertices: [[-7,-4,2],[-7,4,-2],[7,-2,-4],[7,2,4],[-1,-2,-8],[-1,2,8],
    [1,-8,2],[1,8,-2],[-3,-6,-3],[-3,6,3],[3,-3,6],[3,3,-6]],
  facets: ["AFKG","AIEB","BELH","CDHL","DCGK","CEIG","ABJF","DHJF","AGI","BHJ","CLE","DKF"],
  // Table 4 minima in eighths of the period, with their orientation indices.
  sites: [[0,2,3,6],[0,6,1,5],[1,0,6,1],[2,3,0,3],[2,5,4,4],[3,0,2,2],
    [4,2,5,5],[4,6,7,6],[5,4,2,1],[6,1,0,4],[6,7,4,3],[7,4,6,2]],
  // Proper signed coordinate permutations in the integer vertex frame.
  orientations: [[1,2,3],[-1,-2,3],[-3,-1,2],[3,1,2],[2,3,1],[-2,3,-1]],
};
