// An Item turned by a 4x4 matrix given as 16 numbers, row by row (DockPosition.js makes them): the frame that lays a side dock onto the screen,
// or an item that stands upright again inside it. The one place that makes a Matrix4x4 of such an array.
import QtQuick

Item {
  id: item

  property var matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

  transform: Matrix4x4 {
    matrix: Qt.matrix4x4(item.matrix[0], item.matrix[1], item.matrix[2], item.matrix[3], item.matrix[4], item.matrix[5], item.matrix[6],
      item.matrix[7], item.matrix[8], item.matrix[9], item.matrix[10], item.matrix[11], item.matrix[12], item.matrix[13], item.matrix[14], item.matrix[15])
  }
}
