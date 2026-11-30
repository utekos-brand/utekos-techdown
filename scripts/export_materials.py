"""Identical texture/material copies for static and animated product export."""

import bpy


class ExportMaterials:
    def __init__(self):
        self.materials = {}
        self.images = {}

    def copy(self, original):
        if original in self.materials:
            return self.materials[original]
        mat = original.copy()
        self.materials[original] = mat
        if not mat.node_tree:
            return mat
        for node in mat.node_tree.nodes:
            if node.type != 'TEX_IMAGE' or not node.image:
                continue
            original_im = node.image
            if original_im not in self.images:
                im = original_im.copy()
                self.images[original_im] = im
                label = original_im.name.lower()
                limit = 2048 if 'logo' in label else 1536 if any(t in label for t in ['reference', 'maritime']) else 512
                width, height = im.size
                if max(width, height) > limit:
                    factor = limit / max(width, height)
                    im.scale(round(width * factor), round(height * factor))
                im.pack()
            node.image = self.images[original_im]
        return mat

    def clear(self):
        for mat in self.materials.values():
            bpy.data.materials.remove(mat)
        for im in self.images.values():
            bpy.data.images.remove(im)
