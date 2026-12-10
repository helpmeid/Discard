(function (root) {
  'use strict';
  // Theme references: https://rblxguide.com/games/murder-mystery-2/maps
  // Each entry defines original dimensions, circulation, materials and landmarks.
  const definitions = [
    // Name, reference, collection, architecture, ground, structure, accent, width, depth, layout
    ['Copper Reserve','Bank 2','Regular','vault',0x343653,0x5b526c,0xffbf69,16,13,0],
    ['Verdigris Genetics','Bio Lab','Regular','lab',0x233e3b,0x365452,0x78ffbc,15,16,1],
    ['Ironworks Dispatch','Factory','Regular','plant',0x393139,0x5a3b3d,0xff884e,18,15,3],
    ['Beacon Medical','Hospital 3','Regular','ward',0x35455b,0x69879a,0x8feeff,16,15,2],
    ['The Marlowe','Hotel 2','Regular','hotel',0x422b49,0x6b4565,0xffce87,16,17,4],
    ['Juniper House','House 2','Regular','house',0x424a37,0x74634e,0xffa973,13,13,5],
    ['Ashgrove Estate','Mansion 2','Regular','manor',0x462e3b,0x6e4350,0xf4c77e,17,17,0],
    ['Redline Garrison','Mil-Base','Regular','yard',0x4b4436,0x66604b,0xff6d54,19,15,4],
    ['Daybreak Tower','Office 3','Regular','office',0x323b59,0x545778,0x82d5ff,13,17,1],
    ['Harbor Precinct','Police Station','Regular','precinct',0x263752,0x425874,0xffa35c,17,14,3],
    ['Helix Observatory','Research Facility','Regular','reactor',0x282741,0x443e61,0xaf94ff,18,18,6],
    ['Parcel & Co.','Workplace','Regular','plant',0x414152,0x655d66,0xf5d871,16,12,5],
    ['First National Exchange','Bank','Archive','vault',0x4f4040,0x7a5b4a,0xe2b76c,13,15,2],
    ['Bluebell Stables','Barn','Archive','farm',0x3b483a,0x874d46,0xffd187,17,13,4],
    ['Mercy Clinic','Hospital','Archive','ward',0x435550,0x698172,0xf4a487,13,14,5],
    ['Silverline Ward','Hospital 2','Archive','ward',0x30384c,0x585c86,0x86dfce,14,17,0],
    ['The Night Porter','Hotel','Archive','hotel',0x342a45,0x6a4962,0xe49cfd,14,15,6],
    ['Cedar Bungalow','House 1','Archive','house',0x4b3e35,0x806557,0xffdc99,12,14,2],
    ['Prism Cleanroom','Lab 2','Archive','lab',0x394653,0x496783,0xff87d9,14,16,3],
    ['Foxglove Hall','Mansion','Archive','manor',0x3a344a,0x615271,0xf0b677,15,16,5],
    ['Dustwatch Depot','Mil-Base (Original)','Archive','yard',0x5d4b41,0x7f6c50,0xedc883,18,13,1],
    ['Lantern Oreworks','Mineshaft','Archive','mine',0x342e39,0x66525a,0xff994e,17,15,5],
    ['Carbon Copy','Office 2','Archive','office',0x3f4b4d,0x647075,0xffc875,12,16,0],
    ['Willow Wetlands','Pond','Archive','garden',0x354937,0x536348,0x88dff1,17,17,6],
    ['Analog Studios','nStudio / nSOffice','Archive','studio',0x392d4c,0x635079,0xff85ad,16,14,4],
    ['Saltwind Boardwalk','Pier','Seasonal','coast',0x51443e,0x866452,0x6bf0e1,19,13,3],
    ['Alpenglow Market','Ski Village','Seasonal','snow',0x526b8a,0x738ca8,0xff9b70,18,17,0],
    ['Peregrine Orbiter','Spaceship','Seasonal','reactor',0x252d49,0x465774,0x81efff,15,18,3],
    ['Glasswater Deck','Yacht','Seasonal','coast',0x325674,0x6891a6,0xffd07d,13,18,6],
    ['Starbell Piazza','Christmas in Italy','Seasonal','snow',0x57556b,0x916466,0xffbb68,18,16,5],
    ['Crimson Keep',"Vampire’s Castle",'Seasonal','manor',0x382c46,0x594067,0xff6f9c,18,18,2],
    ['Sunspoke Retreat','Beach Resort','Seasonal','coast',0x746052,0xad886a,0x65ffcf,18,16,1],
    ['Northstar Chalet','Ski Lodge','Seasonal','snow',0x4f5b66,0x8b7775,0xffb172,16,16,4],
    ['Frostglass Palace','Ice Castle','Seasonal','ice',0x526789,0x728caf,0x92f6ff,17,17,1],
    ['Hollow Harvest','Barn (Infection)','Seasonal','farm',0x4b3837,0x81513c,0xff9259,16,18,6],
    ['Black Quartz Cut','Mineshaft 2','Seasonal','mine',0x34324b,0x66556e,0xdf8bff,18,16,0],
    ['Midwinter Terminal','Train Station','Seasonal','rail',0x404f68,0x68788b,0xf7b45e,19,14,2],
    ['Cinder Orchard','Farmhouse','Seasonal','farm',0x4f443a,0x7c5749,0xffbc5f,16,15,3],
    ['Mothlight Manor','Manor','Seasonal','manor',0x373746,0x68627e,0xc3a1ff,15,18,1],
    ['Pine Ember Lodge','Log Cabin','Seasonal','snow',0x4c5a64,0x845c50,0xffad71,14,13,6],
    ['Clockwork Giftworks','Workshop','Seasonal','plant',0x3f5157,0x687a72,0xff8281,16,17,2],
    ['Quietwood Haunt','Haunted House 2','Seasonal','house',0x39334e,0x5d4c71,0xba96ff,15,14,3],
  ];
  const TILE = 2.6;
  const maps = definitions.map(([name, inspiration, collection, theme, floor, wall, accent, width, depth, layout], id) =>
    ({id, name, inspiration, collection, theme, floor, wall, accent, width, depth, layout}));

  function arena(map) {
    const {width, depth, layout} = map;
    const grid = Array.from({length: depth}, () => Array(width).fill(0));
    const put = (x, z, value = 1) => { grid[z][x] = value; };
    const row = (z, from, to, gaps) => {
      for (let x = from; x <= to; x++) if (!gaps.includes(x)) put(x, z);
    };
    const column = (x, from, to, gaps) => {
      for (let z = from; z <= to; z++) if (!gaps.includes(z)) put(x, z);
    };
    row(0, 0, width - 1, []);
    row(depth - 1, 0, width - 1, []);
    column(0, 0, depth - 1, []);
    column(width - 1, 0, depth - 1, []);
    const x = width >> 1, z = depth >> 1;
    switch (layout) {
      case 0: // Four wings around a central concourse.
        column(x - 2, 2, depth - 3, [4, z, depth - 5]);
        column(x + 2, 2, depth - 3, [3, z, depth - 4]);
        row(z, 2, x - 3, [3]); row(z + 1, x + 3, width - 3, [width - 4]);
        break;
      case 1: // Offset laboratories open onto a looping corridor.
        row(z - 3, 2, width - 3, [4, x + 2]); row(z + 3, 2, width - 3, [x - 2, width - 4]);
        column(x, 1, z - 3, [2]); column(x + 1, z + 4, depth - 2, [depth - 3]);
        break;
      case 2: // Two banks of rooms with a broad crossing.
        row(z, 2, width - 3, [4, x, width - 5]);
        column(x - 2, 2, z - 1, [3]); column(x + 2, z + 1, depth - 3, [depth - 4]);
        row(3, x + 1, width - 3, [x + 3]); row(depth - 4, 2, x, [4]);
        break;
      case 3: // Staggered cover gives each lane two exits.
        column(3, 2, depth - 4, [5, z]); column(x, 3, depth - 3, [z - 1, z + 2]);
        column(width - 4, 3, depth - 3, [5, z + 1]);
        row(z + 3, 4, x - 1, [x - 2]);
        break;
      case 4: // Open center with two long galleries.
        row(3, 2, width - 3, [4, x, width - 5]);
        row(depth - 4, 2, width - 3, [3, x + 1, width - 4]);
        column(x - 3, z - 2, z + 1, [z]); column(x + 3, z - 1, z + 2, [z + 1]);
        break;
      case 5: // Zig-zag hall with alternate routes around the far ends.
        row(z - 3, 1, x + 3, [3, x]);
        row(z + 2, x - 3, width - 2, [x, width - 4]);
        column(x, z - 2, z + 1, [z]);
        column(x + 2, 2, z - 4, [3]);
        break;
      case 6: // Island and perimeter trail.
        row(z - 2, x - 3, x + 3, [x]);
        row(z + 2, x - 3, x + 3, [x - 1]);
        column(x - 3, z - 1, z + 1, [z]); column(x + 3, z - 1, z + 1, [z]);
        break;
    }
    // Theme-specific architecture, preserving a connected walkable grid.
    const connected=()=>{const cells=[];for(let j=1;j<depth-1;j++)for(let i=1;i<width-1;i++)if(!grid[j][i])cells.push([i,j]);if(!cells.length)return false;const seen=new Set(),queue=[cells[0]];for(let n=0;n<queue.length;n++){const [i,j]=queue[n],key=j*width+i;if(seen.has(key))continue;seen.add(key);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(grid[j+b]?.[i+a]===0&&!seen.has((j+b)*width+i+a))queue.push([i+a,j+b]);}return seen.size===cells.length;};
    const cover=(i,j)=>{if(i<2||j<2||i>=width-2||j>=depth-2||grid[j][i])return;put(i,j);if(!connected())put(i,j,0);};
    switch(map.theme){
      case 'ward':case 'lab': for(let j=3;j<depth-3;j+=4){cover(2,j);cover(width-3,j);}break;
      case 'mine':for(let j=3;j<depth-3;j+=3){cover(x+(j%2?2:-2),j);cover(x+(j%2?3:-3),j);}break;
      case 'manor':case 'house':case 'hotel':for(let i=3;i<width-3;i+=3){cover(i,z-2);cover(i,z+2);}break;
      case 'plant':case 'rail':case 'yard':for(let i=3;i<width-3;i+=4)for(let j=3;j<depth-3;j+=4)cover(i,j);break;
      case 'garden':case 'farm':case 'snow':for(let j=3;j<depth-3;j+=4)cover(3+(j*3+map.id)%(width-6),j);break;
      default:for(let i=3;i<width-3;i+=4)cover(i,3+(i+map.id)%(depth-6));
    }
    // Individual map signatures: deterministic, connected and different for every arena.
    const seed=(n)=>{let v=Math.imul(n+map.id*7919,2654435761);return (v>>>0)/4294967296;};
    const signature=map.id%5;
    for(let n=0;n<5+map.id%4;n++){
      const i=2+Math.floor(seed(n*2+1)*(width-4)),j=2+Math.floor(seed(n*2+2)*(depth-4));
      if(signature===0){cover(i,j);cover(i+1,j);}
      else if(signature===1){cover(i,j);cover(i,j+1);}
      else if(signature===2){cover(i,j);cover(i+1,j+1);}
      else if(signature===3){cover(i,j);cover(i+1,j);cover(i,j+1);}
      else {cover(i,j);}
    }
    // Carve nonrectangular footprints; mark unused exterior separately.
    const outside=(i,j)=>{const u=i/(width-1),v=j/(depth-1);switch(map.id%6){
      case 0:return u>.65&&v<.32;
      case 1:return (u<.24||u>.76)&&(v<.25||v>.75);
      case 2:return u<.28&&v>.58||u>.72&&v<.42;
      case 3:return Math.abs(u-.5)+Math.abs(v-.5)>.72;
      case 4:return u>.65&&v>.65||u<.25&&v<.25;
      default:return (u<.23||u>.77)&&v>.34&&v<.66;
    }};
    for(let j=1;j<depth-1;j++)for(let i=1;i<width-1;i++)if(outside(i,j)){const old=grid[j][i];put(i,j,1);if(!connected())put(i,j,old);}
    // Only hide exterior tiles that are fully separated from walkable space.
    for(let j=0;j<depth;j++)for(let i=0;i<width;i++)if(outside(i,j)&&grid[j][i]===1&&[[1,0],[-1,0],[0,1],[0,-1]].every(([a,b])=>grid[j+b]?.[i+a]!==0))put(i,j,3);
    // Distinct room partitions, alcoves and winding corridors per map.
    for(let n=0;n<4;n++){
      const i=3+Math.floor(seed(41+n*4)*(width-6)),j=3+Math.floor(seed(42+n*4)*(depth-6));
      const horizontal=seed(43+n*4)>.5;
      const length=3+Math.floor(seed(44+n*4)*4);
      const gap=1+Math.floor(seed(70+n)*Math.max(1,length-2));
      for(let k=0;k<length;k++)if(k!==gap)cover(i+(horizontal?k:0),j+(horizontal?0:k));
      if(map.id%3===0){cover(i+1,j+1);cover(i+1,j+2);}
    }
    const sectors = [[2,2],[width-3,2],[2,depth-3],[width-3,depth-3],[x,z]];
    const landmarks = [];
    for (const [i, [a, b]] of sectors.entries()) {
      const cells = [[a,b],[a+1,b],[a,b+1],[a-1,b],[a,b-1]];
      const spot = cells.find(([u,v]) => grid[v][u] === 0 && Math.abs(u-x)+Math.abs(v-z) !== 1);
      if (!spot) continue;
      // Only place cover if it cannot seal any narrow route.
      const [u,v] = spot;
      const neighbors = [[1,0],[0,1],[-1,0],[0,-1]];
      if (neighbors.filter(([du,dv]) => grid[v+dv]?.[u+du] === 0).length >= 3 && i !== 4) put(u,v,2);
      landmarks.push({x:(u+.5)*TILE, z:(v+.5)*TILE, index:i, solid:grid[v][u] === 2});
    }
    const doors=[];
    for(let j=2;j<depth-2;j++)for(let i=2;i<width-2;i++){
      if(grid[j][i]!==0)continue;
      const wall=(a,b)=>grid[b]?.[a]===1;
      const horizontal=wall(i-1,j)&&wall(i+1,j)&&grid[j-1][i]===0&&grid[j+1][i]===0;
      const vertical=wall(i,j-1)&&wall(i,j+1)&&grid[j][i-1]===0&&grid[j][i+1]===0;
      if((horizontal!==vertical)&&doors.every(d=>Math.abs(d.i-i)+Math.abs(d.j-j)>3))doors.push({i,j,x:(i+.5)*TILE,z:(j+.5)*TILE,horizontal,open:false});
    }
    const closets=[];
    for(let j=2;j<depth-2;j++)for(let i=2;i<width-2;i++){
      if(grid[j][i]!==1||closets.length>=4||outside(i,j))continue;
      const exits=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>grid[j+b]?.[i+a]===0);
      if(exits.length!==1)continue;
      const [a,b]=exits[0];closets.push({i,j,x:(i+.5)*TILE,z:(j+.5)*TILE,horizontal:b!==0,exitX:a,exitZ:b,open:false,closet:true});grid[j][i]=0;
    }
    doors.push(...closets);
    const open = grid.flatMap((line, j) => line.flatMap((value, i) => value ? [] : [{x:(i+.5)*TILE,z:(j+.5)*TILE,i,j}]));
    return {...map, grid, landmarks, open:open.filter(p=>!doors.some(d=>d.i===p.i&&d.j===p.j)), doors};
  }

  const api = {maps, arena, TILE};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BlockMysteryMaps = api;
})(globalThis);
